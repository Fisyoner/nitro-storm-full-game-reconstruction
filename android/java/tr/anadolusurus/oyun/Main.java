package tr.anadolusurus.oyun;

import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public final class Main extends Activity {
  private WebView web; private static Server server; private long back;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); Window w = getWindow(); w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams a = w.getAttributes(); a.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; w.setAttributes(a); }
    start();
  }
  private void start() {
    try { if (server == null) { final android.content.res.AssetManager am = getApplicationContext().getAssets(); server = new Server(new Server.Files() { public Server.Item open(String p) { try { AssetFileDescriptor d = am.openFd("oyun/" + p); return new Server.Item(d.createInputStream(), d.getLength()); } catch (IOException e) { return null; } } }, 38471); } }
    catch (IOException e) { Toast.makeText(this, "Oyun başlatılamadı: " + e.getMessage(), Toast.LENGTH_LONG).show(); finish(); return; }
    final String home = "http://127.0.0.1:" + server.port + "/";
    web = new WebView(this); web.setBackgroundColor(Color.rgb(11, 20, 24)); web.setOverScrollMode(View.OVER_SCROLL_NEVER); setContentView(web); immersive();
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setSupportZoom(false); s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (r.getUrl().toString().startsWith(home)) return false; try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (RuntimeException e) { /* no browser */ } return true; }
      // the system may reclaim the graphics process on low memory: start again instead of closing the app
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) { ((ViewGroup) v.getParent()).removeView(v); v.destroy(); web = null; Toast.makeText(Main.this, "Bellek yetmedi, oyun yeniden açılıyor. Ayarlardan grafik düzeyini düşürebilirsiniz.", Toast.LENGTH_LONG).show(); start(); } return true; }
    });
    web.setWebChromeClient(new WebChromeClient()); web.loadUrl(home + "index.html"); web.requestFocus();
  }
  @SuppressWarnings("deprecation") private void immersive() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
  @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
  @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); immersive(); }
  @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }
  /** Back works like Esc in the game; pressing it twice quickly leaves. */
  @SuppressWarnings("deprecation") @Override public void onBackPressed() {
    long t = System.currentTimeMillis(); if (t - back < 1500) { finish(); return; } back = t; Toast.makeText(this, "Çıkmak için tekrar basın", Toast.LENGTH_SHORT).show();
    if (web != null) web.evaluateJavascript("for(const t of['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'Escape',key:'Escape',bubbles:true,cancelable:true}))", null);
  }
}
