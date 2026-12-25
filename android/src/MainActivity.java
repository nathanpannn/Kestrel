package io.github.nathanpannn.kestrel;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Offline Android host for the exact mobile WebGL game embedded in this APK. */
@SuppressWarnings("deprecation") // Compatibility paths for Android 8 through 12.
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ENTRY = "https://" + HOST + "/game/index.html";
    private WebView game;
    private boolean pageReady;
    private int thermalStatus = -1;
    private Runnable stopThermal;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        openGame();
        if (Build.VERSION.SDK_INT >= 29) stopThermal = ThermalApi29.subscribe(this);
    }

    // Keep the Android 10 listener type out of classes loaded on Android 8/9.
    private static final class ThermalApi29 {
        static Runnable subscribe(MainActivity activity) {
            PowerManager power = activity.getSystemService(PowerManager.class);
            if (power == null) return null;
            PowerManager.OnThermalStatusChangedListener listener = activity::onThermal;
            try {
                activity.onThermal(power.getCurrentThermalStatus());
                power.addThermalStatusListener(activity.getMainExecutor(), listener);
            } catch (RuntimeException unavailable) {
                // Frame-time adaptation still works on devices without a thermal service.
                activity.onThermal(-1);
                return null;
            }
            return () -> {
                try { power.removeThermalStatusListener(listener); }
                catch (RuntimeException unavailable) { /* Service already stopped. */ }
            };
        }
    }

    private boolean localPageReady() {
        return pageReady && game != null && !isFinishing() && !isDestroyed()
            && ENTRY.equals(game.getUrl());
    }

    private void onThermal(int level) {
        thermalStatus = level >= 0 && level <= 6 ? level : -1;
        sendThermalStatus();
    }

    private void sendThermalStatus() {
        if (!localPageReady()) return;
        // One-way notification to the bundled page only. The integer is also
        // available if the renderer module is still loading when this runs.
        game.evaluateJavascript("window.kestrelThermalStatus=" + thermalStatus + ";"
            + "if(typeof window.kestrelThermal==='function')"
            + "window.kestrelThermal(window.kestrelThermalStatus);", null);
    }

    private void openGame() {
        WebView view = new WebView(this);
        pageReady = false;
        game = view;
        view.setBackgroundColor(Color.rgb(10, 15, 22));
        WebSettings options = view.getSettings();
        options.setAllowFileAccess(false);
        options.setAllowContentAccess(false);
        options.setBlockNetworkLoads(true);
        options.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        options.setDomStorageEnabled(true);
        options.setJavaScriptEnabled(true);
        options.setSupportZoom(false);
        options.setTextZoom(100);
        options.setCacheMode(WebSettings.LOAD_NO_CACHE);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setVerticalScrollBarEnabled(false);
        view.setHorizontalScrollBarEnabled(false);
        view.setWebViewClient(new LocalGame(getAssets()));
        setContentView(view);
        fullscreen();
        view.requestFocus();
        view.loadUrl(ENTRY);
    }

    // No Java object exposed to JavaScript, listening socket or network permission.
    // A virtual HTTPS origin lets ES modules, fetch and local storage work offline.
    private final class LocalGame extends WebViewClient {
        private final AssetManager assets;
        LocalGame(AssetManager assets) { this.assets = assets; }

        @Override public void onPageStarted(WebView view, String url, Bitmap favicon) {
            if (view == game) pageReady = false;
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view != game) return;
            pageReady = ENTRY.equals(url);
            sendThermalStatus();
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !ENTRY.equals(request.getUrl().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getAuthority())
                || !"GET".equals(request.getMethod()) || path == null
                || !path.matches("/game/(assets/|vendor/)?[a-zA-Z0-9_.-]+")
                || path.contains("..")) return missing();
            try {
                InputStream stream = assets.open(path.substring(1), AssetManager.ACCESS_STREAMING);
                String type = mime(path);
                String charset = type.startsWith("text/") ? "UTF-8" : null;
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");
                headers.put("X-Content-Type-Options", "nosniff");
                headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self'; "
                    + "img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
                    + "object-src 'none'; base-uri 'none'; frame-src 'none'");
                return new WebResourceResponse(type, charset, 200, "OK", headers, stream);
            } catch (IOException e) {
                return missing();
            }
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view != game) return true;
            game = null;
            setContentView(new View(MainActivity.this));
            view.destroy();
            if (!isFinishing() && !isDestroyed()) {
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("Kestrel Motorsport")
                    .setMessage("The graphics session stopped. Return to the garage and try Performance mode.")
                    .setPositiveButton("Garage", (dialog, button) -> openGame())
                    .setNegativeButton("Exit", (dialog, button) -> finish())
                    .setCancelable(false).show();
            }
            return true;
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
            null, new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".webmanifest")) return "application/manifest+json";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".ttf")) return "font/ttf";
        if (path.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private void handleBack() {
        if (!localPageReady()) { finish(); return; }
        WebView current = game;
        current.evaluateJavascript("(()=>{"
            + "if(typeof window.kestrelBack==='function')return window.kestrelBack()===true;"
            + "for(const [panel,button] of [['race','pause'],['paused','leave']]){"
            + "if(!document.getElementById(panel)?.hidden&&document.getElementById(button)){"
            + "document.getElementById(button).click();return true;}}return false;})()",
            handled -> { if (game == current && !"true".equals(handled)) finish(); });
    }

    @Override public void onBackPressed() { handleBack(); }

    private void fullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }

    @Override protected void onPause() {
        if (game != null) {
            if (localPageReady()) game.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) {
            game.onResume();
            sendThermalStatus();
        }
    }

    @Override protected void onDestroy() {
        pageReady = false;
        if (stopThermal != null) {
            stopThermal.run();
            stopThermal = null;
        }
        if (game != null) {
            setContentView(new View(this));
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }
}
