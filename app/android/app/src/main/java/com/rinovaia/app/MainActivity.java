package com.rinovaia.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * RINOVAIA para Android. La plataforma completa va dentro (assets/web) y se sirve con el mismo origen que el sitio,
 * https://www.rinovaia.com, sin tocar la red: abre igual con o sin internet y los servicios en línea la reconocen.
 */
public class MainActivity extends Activity {
    private static final String HOST = "www.rinovaia.com", INICIO = "https://" + HOST + "/interno.html";
    private static final int ARCHIVOS = 1, PERMISOS = 2;
    private static final Pattern RANGO = Pattern.compile("^bytes=(\\d*)-(\\d*)$");
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        String[] m = {"html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "webp", "image/webp",
            "ico", "image/x-icon", "woff2", "font/woff2", "webmanifest", "application/manifest+json", "mp4", "video/mp4", "mp3", "audio/mpeg", "vtt", "text/vtt"};
        for (int i = 0; i < m.length; i += 2) MIME.put(m[i], m[i + 1]);
    }

    private FrameLayout raiz;
    private WebView web;
    private View pantalla; // video a pantalla completa
    private WebChromeClient.CustomViewCallback pantallaFin;
    private ValueCallback<Uri[]> eligiendo;
    private Uri foto;
    private Runnable alPermitir, alNegar;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(getColor(R.color.fondo));
        if (Build.VERSION.SDK_INT >= 30) raiz.setOnApplyWindowInsetsListener((v, in) -> {
            android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(raiz);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::atras);
        crea();
    }

    private void crea() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")") + " RinovaiaApp/" + BuildConfig.VERSION_NAME + " (android)");
        web.addJavascriptInterface(new Puente(), "RinovaAndroid");
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Cromo());
        web.setDownloadListener((url, ua, cd, mime, n) -> { if (url.startsWith("http")) afuera(Uri.parse(url)); });
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(INICIO);
    }

    @Override @SuppressWarnings("deprecation") public void onBackPressed() { atras(); }
    private void atras() {
        if (pantalla != null) pantallaFin.onCustomViewHidden();
        else if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true); // cerrar de golpe terminaría la sesión
    }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }

    private void afuera(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Exception e) { aviso("No hay una aplicación para abrir esta liga."); }
    }
    private void aviso(String t) { runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_LONG).show()); }

    private void conPermiso(Runnable si, Runnable no, String... ps) {
        for (String p : ps) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) { alPermitir = si; alNegar = no; requestPermissions(ps, PERMISOS); return; }
        si.run();
    }
    @Override public void onRequestPermissionsResult(int c, String[] ps, int[] r) {
        if (c != PERMISOS) return;
        boolean ok = false;
        for (int x : r) ok |= x == PackageManager.PERMISSION_GRANTED;
        Runnable f = ok ? alPermitir : alNegar;
        alPermitir = alNegar = null;
        if (f != null) f.run();
    }

    /* ---------- Archivos de la plataforma ---------- */
    private class Cliente extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost()) || !"GET".equals(q.getMethod())) return null;
            String p = u.getPath();
            if (p == null || p.isEmpty() || p.endsWith("/")) p = (p == null || p.isEmpty() ? "/" : p) + "index.html";
            if (p.contains("..")) return null;
            String ext = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT), mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            boolean texto = mime.startsWith("text/") || ext.equals("json") || ext.equals("svg");
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            try {
                if (ext.equals("mp4") || ext.equals("mp3")) return medio("web" + p, mime, q.getRequestHeaders(), h);
                return new WebResourceResponse(mime, texto ? "utf-8" : null, 200, "OK", h, getAssets().open("web" + p));
            } catch (IOException e) { return null; } // no viene en la aplicación: se pide por internet
        }
        private WebResourceResponse medio(String a, String mime, Map<String, String> pide, Map<String, String> h) throws IOException {
            AssetFileDescriptor f = getAssets().openFd(a);
            long n = f.getLength(), de = 0, hasta = n - 1;
            String r = null;
            for (Map.Entry<String, String> e : pide.entrySet()) if ("range".equalsIgnoreCase(e.getKey())) r = e.getValue();
            Matcher m = r == null ? null : RANGO.matcher(r);
            boolean parte = m != null && m.matches() && !(m.group(1).isEmpty() && m.group(2).isEmpty());
            if (parte) {
                if (m.group(1).isEmpty()) de = Math.max(0, n - Long.parseLong(m.group(2)));
                else { de = Long.parseLong(m.group(1)); if (!m.group(2).isEmpty()) hasta = Math.min(hasta, Long.parseLong(m.group(2))); }
            }
            h.put("Accept-Ranges", "bytes");
            if (de > hasta) { f.close(); h.put("Content-Range", "bytes */" + n); return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
            InputStream in = f.createInputStream();
            for (long s = de; s > 0; ) { long k = in.skip(s); if (k <= 0) break; s -= k; }
            h.put("Content-Length", String.valueOf(hasta - de + 1));
            if (parte) h.put("Content-Range", "bytes " + de + "-" + hasta + "/" + n);
            return new WebResourceResponse(mime, null, parte ? 206 : 200, parte ? "Partial Content" : "OK", h, new Tramo(in, hasta - de + 1));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
            if (String.valueOf(u.getScheme()).matches("https?|mailto|tel|geo|whatsapp")) afuera(u);
            return true;
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // El sistema cerró la página por falta de memoria: se abre de nuevo; lo guardado sigue en el equipo
            raiz.removeView(web); web.destroy(); crea(); return true;
        }
    }
    private static class Tramo extends FilterInputStream {
        private long queda;
        Tramo(InputStream in, long n) { super(in); queda = n; }
        @Override public int read() throws IOException { if (queda <= 0) return -1; int c = in.read(); if (c >= 0) queda--; return c; }
        @Override public int read(byte[] b, int o, int l) throws IOException { if (queda <= 0) return -1; int c = in.read(b, o, (int) Math.min(l, queda)); if (c > 0) queda -= c; return c; }
        @Override public int available() throws IOException { return (int) Math.min(queda, in.available()); }
    }

    /* ---------- Fotos y planos, ubicación, micrófono y video ---------- */
    private class Cromo extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (eligiendo != null) eligiendo.onReceiveValue(null);
            eligiendo = cb; foto = null;
            List<String> tipos = new ArrayList<>();
            boolean imagen = false;
            for (String t : p.getAcceptTypes()) for (String x : t.split(",")) {
                x = x.trim().toLowerCase(Locale.ROOT);
                if (x.startsWith(".")) { String e = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(x.substring(1)); x = e == null ? "*/*" : e; }
                if (!x.isEmpty()) { tipos.add(x); imagen |= x.startsWith("image/"); }
            }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(tipos.size() == 1 ? tipos.get(0) : "*/*");
            if (tipos.size() > 1 && !tipos.contains("*/*")) i.putExtra(Intent.EXTRA_MIME_TYPES, tipos.toArray(new String[0]));
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            Intent c = Intent.createChooser(i, "Elige un archivo");
            if (imagen && Build.VERSION.SDK_INT >= 29) try {
                ContentValues d = new ContentValues();
                d.put(MediaStore.Images.Media.DISPLAY_NAME, "rinovaia-" + System.currentTimeMillis() + ".jpg");
                d.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                foto = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, d);
                Intent k = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, foto).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                k.setClipData(ClipData.newRawUri("", foto));
                c.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{k});
            } catch (Exception e) { foto = null; }
            try { startActivityForResult(c, ARCHIVOS); } catch (Exception e) { termina(null); }
            return true;
        }
        @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback cb) {
            conPermiso(() -> cb.invoke(o, true, false), () -> cb.invoke(o, false, false), Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        @Override public void onPermissionRequest(PermissionRequest q) {
            boolean mic = HOST.equals(q.getOrigin().getHost());
            for (String r : q.getResources()) mic &= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r);
            if (!mic) { q.deny(); return; }
            conPermiso(() -> q.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}), q::deny, Manifest.permission.RECORD_AUDIO);
        }
        @Override public void onShowCustomView(View v, CustomViewCallback cb) {
            if (pantalla != null) { cb.onCustomViewHidden(); return; }
            pantalla = v; pantallaFin = cb; web.setVisibility(View.GONE); raiz.addView(v, new FrameLayout.LayoutParams(-1, -1));
        }
        @Override public void onHideCustomView() { if (pantalla == null) return; raiz.removeView(pantalla); pantalla = null; web.setVisibility(View.VISIBLE); }
    }
    @Override protected void onActivityResult(int c, int r, Intent d) {
        if (c != ARCHIVOS) { super.onActivityResult(c, r, d); return; }
        Uri[] u = null;
        if (r == RESULT_OK) {
            if (d != null && d.getClipData() != null && d.getClipData().getItemCount() > 0 && d.getData() == null) {
                u = new Uri[d.getClipData().getItemCount()];
                for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri();
            } else if (d != null && d.getData() != null) u = new Uri[]{d.getData()};
            else if (foto != null) { u = new Uri[]{foto}; foto = null; }
        }
        termina(u);
    }
    private void termina(Uri[] u) {
        if (foto != null) try { getContentResolver().delete(foto, null, null); } catch (Exception e) { /* no se usó la cámara */ }
        foto = null;
        if (eligiendo != null) eligiendo.onReceiveValue(u);
        eligiendo = null;
    }

    /* ---------- Lo que la página le pide al equipo (app/nativo.js) ---------- */
    private class Puente {
        private final Map<Integer, Object[]> abiertos = new HashMap<>();
        private int sig = 0;

        @JavascriptInterface public void aviso(String t) { MainActivity.this.aviso(t); }

        @JavascriptInterface public void imprime(int id, String titulo, boolean horizontal) {
            runOnUiThread(() -> {
                String t = titulo == null || titulo.trim().isEmpty() ? "RINOVAIA" : titulo.trim();
                PrintDocumentAdapter a = web.createPrintDocumentAdapter(t);
                PrintAttributes.MediaSize carta = PrintAttributes.MediaSize.NA_LETTER;
                ((PrintManager) getSystemService(PRINT_SERVICE)).print(t, new PrintDocumentAdapter() {
                    @Override public void onStart() { a.onStart(); }
                    @Override public void onLayout(PrintAttributes o, PrintAttributes n, CancellationSignal c, LayoutResultCallback cb, Bundle e) { a.onLayout(o, n, c, cb, e); }
                    @Override public void onWrite(PageRange[] p, ParcelFileDescriptor d, CancellationSignal c, WriteResultCallback cb) { a.onWrite(p, d, c, cb); }
                    @Override public void onFinish() { a.onFinish(); web.evaluateJavascript("__rinovaListo(" + id + ",true)", null); }
                }, new PrintAttributes.Builder().setMediaSize(horizontal ? carta.asLandscape() : carta).build());
            });
        }

        // Archivos que crea la página: llegan en partes y quedan en Descargas
        @JavascriptInterface public synchronized int abre(String nombre, String mime) throws IOException {
            String n = nombre.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
            if (n.isEmpty()) n = "RINOVAIA";
            Object[] x;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues d = new ContentValues();
                d.put(MediaStore.Downloads.DISPLAY_NAME, n);
                d.put(MediaStore.Downloads.MIME_TYPE, mime.split(";")[0]);
                d.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, d);
                if (u == null) throw new IOException("No hay espacio");
                x = new Object[]{getContentResolver().openOutputStream(u), u, n};
            } else {
                if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(() -> conPermiso(() -> MainActivity.this.aviso("Listo. Vuelve a guardar el archivo."), null, Manifest.permission.WRITE_EXTERNAL_STORAGE));
                    throw new IOException("Falta el permiso de almacenamiento");
                }
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), f = new File(dir, n);
                dir.mkdirs();
                int p = n.lastIndexOf('.');
                for (int i = 1; f.exists(); i++) f = new File(dir, p > 0 ? n.substring(0, p) + " (" + i + ")" + n.substring(p) : n + " (" + i + ")");
                x = new Object[]{new FileOutputStream(f), null, f.getName()};
            }
            abiertos.put(++sig, x);
            return sig;
        }
        @JavascriptInterface public synchronized void parte(int id, String b64) throws IOException { ((OutputStream) abiertos.get(id)[0]).write(Base64.decode(b64, Base64.DEFAULT)); }
        @JavascriptInterface public synchronized void cierra(int id) throws IOException {
            Object[] x = abiertos.remove(id);
            ((OutputStream) x[0]).close();
            if (x[1] != null) { ContentValues d = new ContentValues(); d.put(MediaStore.Downloads.IS_PENDING, 0); getContentResolver().update((Uri) x[1], d, null, null); }
            MainActivity.this.aviso("Guardado en Descargas: " + x[2]);
        }
    }
}
