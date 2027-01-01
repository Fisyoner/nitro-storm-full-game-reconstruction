package tr.anadolusurus.oyun;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

/** Tiny read-only HTTP/1.1 server on the loopback interface: serves the packaged game, with byte ranges for the map archives. No Android classes, so it can be tested on a desktop JVM. */
public final class Server {
  public interface Files { /** null when missing */ Item open(String path) throws IOException; }
  public static final class Item { final InputStream in; final long len; public Item(InputStream in, long len) { this.in = in; this.len = len; } }

  private final Files files; private final ServerSocket ss; private final ExecutorService pool = Executors.newCachedThreadPool();
  public final int port;

  /** The port is part of the web origin that owns the saved game, so the same one is tried first every time. */
  public Server(Files files, int first) throws IOException {
    this.files = files; ServerSocket s = null;
    for (int p = first; p < first + 8 && s == null; p++) { ServerSocket t = new ServerSocket(); try { t.setReuseAddress(true); t.bind(new InetSocketAddress(InetAddress.getByAddress(new byte[] {127, 0, 0, 1}), p), 64); s = t; } catch (BindException e) { t.close(); } }
    if (s == null) throw new IOException("no free port"); ss = s; port = s.getLocalPort();
    Thread th = new Thread(new Runnable() { public void run() { while (!ss.isClosed()) try { final Socket c = ss.accept(); pool.execute(new Runnable() { public void run() { serve(c); } }); } catch (IOException e) { /* closed or aborted */ } } }, "oyun-sunucu");
    th.setDaemon(true); th.start();
  }

  static String mime(String p) {
    String e = p.substring(p.lastIndexOf('.') + 1);
    switch (e) { case "html": return "text/html; charset=utf-8"; case "js": return "text/javascript; charset=utf-8"; case "css": return "text/css; charset=utf-8"; case "json": return "application/json; charset=utf-8"; case "webp": return "image/webp"; case "woff2": return "font/woff2"; case "glb": return "model/gltf-binary"; default: return "application/octet-stream"; }
  }
  private static String line(InputStream in) throws IOException { StringBuilder b = new StringBuilder(); int c; while ((c = in.read()) != -1 && c != '\n') { if (c != '\r') b.append((char) c); if (b.length() > 8192) throw new IOException("line too long"); } return c == -1 && b.length() == 0 ? null : b.toString(); }

  private void serve(Socket c) {
    try {
      c.setSoTimeout(60000); c.setTcpNoDelay(true); InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new BufferedOutputStream(c.getOutputStream(), 65536);
      for (String rq; (rq = line(in)) != null && !rq.isEmpty(); ) {
        String range = null, host = ""; for (String h; (h = line(in)) != null && !h.isEmpty(); ) { String l = h.toLowerCase(Locale.ROOT); if (l.startsWith("range:")) range = l.substring(6).trim(); else if (l.startsWith("host:")) host = l.substring(5).trim(); }
        String[] q = rq.split(" "); boolean head = q[0].equals("HEAD"); if (q.length < 2 || !(head || q[0].equals("GET")) || !host.equals("127.0.0.1:" + port)) { status(out, "400 Bad Request"); break; }
        String p = URLDecoder.decode(q[1].split("[?#]", 2)[0], "UTF-8").substring(1); if (p.isEmpty()) p = "index.html";
        Item f = p.contains("..") ? null : files.open(p); if (f == null) { status(out, "404 Not Found"); continue; }
        try {
          long a = 0, b = f.len - 1; boolean part = false;
          if (range != null && range.startsWith("bytes=") && range.indexOf(',') < 0) try { String[] r = range.substring(6).split("-", -1); if (r[0].isEmpty()) a = Math.max(0, f.len - Long.parseLong(r[1])); else { a = Long.parseLong(r[0]); if (!r[1].isEmpty()) b = Math.min(b, Long.parseLong(r[1])); } part = true; } catch (RuntimeException e) { a = 0; b = f.len - 1; part = false; }
          if (part && a > b) { status(out, "416 Range Not Satisfiable"); continue; }
          long n = b - a + 1; out.write(("HTTP/1.1 " + (part ? "206 Partial Content" : "200 OK") + "\r\nContent-Type: " + mime(p) + "\r\nContent-Length: " + n + "\r\nAccept-Ranges: bytes\r\nCache-Control: no-cache\r\n" + (part ? "Content-Range: bytes " + a + "-" + b + "/" + f.len + "\r\n" : "") + "\r\n").getBytes("ISO-8859-1"));
          if (!head) { for (long s = a; s > 0; ) { long k = f.in.skip(s); if (k <= 0) { if (f.in.read() < 0) throw new EOFException(); k = 1; } s -= k; } byte[] buf = new byte[65536]; while (n > 0) { int k = f.in.read(buf, 0, (int) Math.min(buf.length, n)); if (k < 0) throw new EOFException(); out.write(buf, 0, k); n -= k; } }
          out.flush();
        } finally { f.in.close(); }
      }
    } catch (IOException | RuntimeException e) { /* client went away */ } finally { try { c.close(); } catch (IOException e) { /* ignore */ } }
  }
  private static void status(OutputStream out, String s) throws IOException { out.write(("HTTP/1.1 " + s + "\r\nContent-Length: 0\r\n\r\n").getBytes("ISO-8859-1")); out.flush(); }
}
