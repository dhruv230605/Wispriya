package com.wispriya.web;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final int REQ_PERMS = 1;
    private static final int REQ_FILE = 2;
    private static final String ALERT_CHANNEL = "alerts";
    private static final String RETRY_URL = "https://wispriya.invalid/retry";

    private static WebView sWebView;
    // true until the page has loaded once in this app process: a cold start tells the page to forget
    // what it was listening for (?fresh=1). Unfolding, rotating or reopening from the notification keeps it.
    private static boolean sColdStart = true;
    private WebView webView;

    private static String startUrl() {
        return sColdStart ? BuildConfig.WEB_URL + (BuildConfig.WEB_URL.contains("?") ? "&" : "?") + "fresh=1" : BuildConfig.WEB_URL;
    }
    private PermissionRequest pendingWebPermission;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        NotificationChannel ch = new NotificationChannel(ALERT_CHANNEL, "Alerts", NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true);
        getSystemService(NotificationManager.class).createNotificationChannel(ch);

        // debug builds: lets chrome://inspect (and test tools) see the page
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        webView = new WebView(this);
        sWebView = webView;
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xFF0E1024);
        root.addView(webView, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // Android 15+ draws edge-to-edge: keep the page clear of the status and navigation bars.
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(
                    androidx.core.view.WindowInsetsCompat.Type.systemBars()
                            | androidx.core.view.WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return androidx.core.view.WindowInsetsCompat.CONSUMED;
        });
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        webView.addJavascriptInterface(new Bridge(), "WispriyaAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                if (url != null && url.startsWith(BuildConfig.WEB_URL)) sColdStart = false;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showRetry();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                if (RETRY_URL.equals(req.getUrl().toString())) {
                    v.loadUrl(startUrl());
                    return true;
                }
                return false;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    for (String r : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                            } else {
                                pendingWebPermission = request;
                                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_PERMS);
                            }
                            return;
                        }
                    }
                    request.deny();
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent gallery = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                Intent chooser = Intent.createChooser(gallery, "Select image");
                try {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Images.Media.DISPLAY_NAME, "wispriya_" + System.currentTimeMillis() + ".jpg");
                    cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                    cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                    if (cameraUri != null && cam.resolveActivity(getPackageManager()) != null) {
                        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                    }
                } catch (Exception ignored) {
                    cameraUri = null;
                }
                try {
                    startActivityForResult(chooser, REQ_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    cb.onReceiveValue(null);
                    return false;
                }
                return true;
            }
        });

        List<String> need = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), REQ_PERMS);

        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else webView.loadUrl(startUrl());
    }

    private void showRetry() {
        String html = "<html><body style='font-family:sans-serif;text-align:center;padding:40px;background:#201636;color:#fff'>"
                + "<h2>Cannot reach Wispriya</h2><p>Check your connection.</p>"
                + "<a href='" + RETRY_URL + "' style='color:#D6C3FF;font-size:20px'>Retry</a></body></html>";
        webView.loadDataWithBaseURL("https://wispriya.invalid/", html, "text/html", "utf-8", null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (pendingWebPermission != null) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                pendingWebPermission.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                pendingWebPermission.deny();
            }
            pendingWebPermission = null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != REQ_FILE || fileCallback == null) {
            super.onActivityResult(req, res, data);
            return;
        }
        Uri[] result = null;
        if (res == RESULT_OK) {
            if (data != null && data.getData() != null) result = new Uri[]{data.getData()};
            else if (cameraUri != null) result = new Uri[]{cameraUri};
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
        cameraUri = null;
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        webView.saveState(out);
    }

    // Deliberately no webView.onPause()/pauseTimers() in onPause/onStop: JS + audio must keep running.

    @Override
    protected void onDestroy() {
        if (sWebView == webView) sWebView = null;
        super.onDestroy();
    }

    static void notifyStopped() {
        final WebView w = sWebView;
        if (w != null) w.post(() -> w.evaluateJavascript("window.dispatchEvent(new Event('wispriya-stop'))", null));
    }

    private class Bridge {
        @JavascriptInterface
        public void startListening() {
            startForegroundService(new Intent(MainActivity.this, ListeningService.class));
        }

        @JavascriptInterface
        public void stopListening() {
            stopService(new Intent(MainActivity.this, ListeningService.class));
        }

        @JavascriptInterface
        public void alert(String json) {
            post(json, true);
        }

        @JavascriptInterface
        public void update(String json) {
            post(json, false);
        }

        private String norm(String s) {
            return s.toLowerCase().replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
        }

        private void post(String json, boolean vibrate) {
            try {
                JSONObject a = new JSONObject(json);
                String id = a.optString("id", "");
                String headline = a.optString("headline", "").trim();
                String action = a.optString("action", "").trim();
                // the headline usually already says what to do ("Token 46 called - go to bay 7"); don't repeat it
                boolean repeats = action.isEmpty() || norm(headline).contains(norm(action));
                String body = repeats ? headline : headline + ". " + action;
                String lock = a.optString("lockScreenText", "");
                boolean sensitive = a.optBoolean("sensitive", false);
                int nid = 100 + (id.hashCode() & 0xffff);

                Intent open = new Intent(MainActivity.this, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
                PendingIntent pi = PendingIntent.getActivity(MainActivity.this, nid, open,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                NotificationCompat.Builder b = new NotificationCompat.Builder(MainActivity.this, ALERT_CHANNEL)
                        .setSmallIcon(android.R.drawable.ic_dialog_info)
                        .setContentTitle("Wispriya")
                        .setContentText(body)
                        .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                        .setAutoCancel(true)
                        .setOnlyAlertOnce(true)
                        .setContentIntent(pi)
                        .setVisibility(sensitive ? NotificationCompat.VISIBILITY_PRIVATE : NotificationCompat.VISIBILITY_PUBLIC);
                if (!lock.isEmpty()) {
                    b.setPublicVersion(new NotificationCompat.Builder(MainActivity.this, ALERT_CHANNEL)
                            .setSmallIcon(android.R.drawable.ic_dialog_info)
                            .setContentTitle("Wispriya")
                            .setContentText(lock)
                            .build());
                }
                if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
                    NotificationManagerCompat.from(MainActivity.this).notify(nid, b.build());
                }
                if (vibrate) {
                    Vibrator v = getSystemService(Vibrator.class);
                    if (v != null) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 300, 100, 300}, -1));
                }
            } catch (Exception ignored) {
            }
        }
    }
}
