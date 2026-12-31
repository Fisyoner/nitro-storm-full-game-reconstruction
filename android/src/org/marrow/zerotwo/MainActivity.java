package org.marrow.zerotwo;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Full-screen shell: serves the bundled game to a WebView from http://localhost and lends it the phone's voice. */
public class MainActivity extends Activity {
  private WebView web;
  private TextToSpeech tts;
  private volatile boolean voice;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      try { // layoutInDisplayCutoutMode = SHORT_EDGES
        WindowManager.LayoutParams p = getWindow().getAttributes();
        WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
        getWindow().setAttributes(p);
      } catch (Exception e) { /* keep the default */ }
    }
    tts = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
      @Override public void onInit(int s) { voice = s == TextToSpeech.SUCCESS; }
    });
    web = new WebView(this);
    web.setBackgroundColor(0xff000000);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "AndroidApp");
    web.setWebViewClient(new Client());
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    setContentView(web);
    immersive();
    web.loadUrl("http://localhost/index.html");
  }

  private void immersive() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
  @Override protected void onPause() { if (tts != null) tts.stop(); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); immersive(); }
  @Override protected void onDestroy() { if (tts != null) tts.shutdown(); web.destroy(); super.onDestroy(); }

  /** Back pauses the game or returns to the menu; from the main menu it leaves. */
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.__back && window.__back())", new ValueCallback<String>() {
      @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
    });
  }

  private final class Bridge {
    @JavascriptInterface public void speak(String text, String lang, float pitch, float rate, float volume) {
      if (!voice) return;
      Locale l = "tr".equals(lang) ? new Locale("tr", "TR") : Locale.US;
      if (tts.isLanguageAvailable(l) < TextToSpeech.LANG_AVAILABLE) return;
      tts.setLanguage(l);
      tts.setPitch(pitch);
      tts.setSpeechRate(rate);
      Bundle b = new Bundle();
      b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume);
      tts.speak(text, TextToSpeech.QUEUE_FLUSH, b, "line");
    }
    @JavascriptInterface public void hush() { if (voice) tts.stop(); }
  }

  private final class Client extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
      Uri u = q.getUrl();
      if (!"localhost".equals(u.getHost()) || u.getPort() != -1) return null;
      String p = u.getPath();
      if (p == null || p.equals("/")) p = "/index.html";
      Map<String, String> h = new HashMap<String, String>();
      h.put("Cache-Control", "no-cache");
      try {
        return new WebResourceResponse(mime(p), p.endsWith(".html") ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p));
      } catch (IOException e) {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
      }
    }
    // API 24 method; no @Override because the build uses the API 23 class library.
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
      if ("localhost".equals(q.getUrl().getHost())) return false;
      try { startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl())); } catch (Exception e) { /* no browser */ }
      return true;
    }
  }

  private static String mime(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".json")) return "application/json";
    if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".woff2")) return "font/woff2";
    if (p.endsWith(".glb")) return "model/gltf-binary";
    return "application/octet-stream";
  }
}
