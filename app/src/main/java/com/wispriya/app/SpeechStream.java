package com.wispriya.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.AudioTimestamp;
import android.media.MediaRecorder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** Streams microphone PCM to Sarvam's realtime speech-to-text endpoint. */
final class SpeechStream implements AutoCloseable {
    private static final int RATE = 16000;
    private static final int PACKET_MS = 20;
    private static final int PACKET_BYTES = RATE * 2 * PACKET_MS / 1000;
    private static final int MAX_TRANSPORT_BACKLOG_BYTES = 64 * 900;

    interface Listener {
        void onReady();

        void onResult(String text, boolean isFinal, long speechEndElapsedMs);

        void onError(String code, String message);

        default void onDetectedLanguage(String language) {}

        default void onFinished() {}
    }

    static final class Config {
        final String apiKey;
        final String endpoint;
        final String language;

        Config(String apiKey, String endpoint, String language) {
            this.apiKey = apiKey.trim();
            this.endpoint = endpoint.trim();
            this.language = language.trim().isEmpty() ? "auto" : language.trim();
        }

        static Config fromBuildConfig() {
            return new Config(
                    BuildConfig.SARVAM_API_KEY,
                    BuildConfig.SARVAM_WS_URL,
                    BuildConfig.SARVAM_LANGUAGE);
        }

        Config forDictation() {
            return new Config(apiKey, endpoint, "auto");
        }
    }

    private final Context context;
    private final Listener listener;
    private final Config config;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile boolean finishing;
    private final Runnable finishTimeout = this::completeFinishing;
    private final OkHttpClient http =
            new OkHttpClient.Builder()
                    .followRedirects(false)
                    .readTimeout(0, TimeUnit.MILLISECONDS)
                    .build();
    private volatile WebSocket socket;
    private volatile AudioRecord recorder;
    private volatile SpeechRecognizer recognizer;
    private volatile long audioOriginElapsedMs;
    private final AtomicBoolean audioOriginSet = new AtomicBoolean(false);

    public SpeechStream(Context context, Listener listener, Config config) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        this.config = config;
    }

    public synchronized void start() {
        if (running.get()) return;
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            reportError("MIC_PERMISSION", "Microphone permission has not been granted.");
            return;
        }
        running.set(true);
        if (!config.apiKey.isEmpty() || !config.endpoint.isEmpty()) startCloud();
        else startPlatformRecognizer();
    }

    private void startCloud() {
        try {
            Request.Builder request = new Request.Builder().url(cloudUrl());
            if (!config.apiKey.isEmpty()) request.header("Api-Subscription-Key", config.apiKey);
            socket =
                    http.newWebSocket(
                            request.build(),
                            new WebSocketListener() {
                                @Override
                                public void onOpen(WebSocket ws, Response response) {
                                    if (!running.get()) ws.close(1000, "stopped");
                                }

                                @Override
                                public void onMessage(WebSocket ws, String text) {
                                    handleCloudMessage(ws, text);
                                }

                                @Override
                                public void onFailure(
                                        WebSocket ws, Throwable failure, Response response) {
                                    if (!running.get()) return;
                                    if (finishing) {
                                        main.post(SpeechStream.this::completeFinishing);
                                    } else {
                                        stopInternal();
                                        String detail =
                                                response != null
                                                                && (response.code() == 401
                                                                        || response.code() == 403)
                                                        ? "Check the Sarvam API key."
                                                        : "Try connecting again.";
                                        reportError(
                                                "STREAM_CONNECT",
                                                "Couldn't connect to Sarvam speech. " + detail);
                                    }
                                }

                                @Override
                                public void onClosing(WebSocket ws, int code, String reason) {
                                    if (!running.get()) return;
                                    if (finishing && code == 1000) {
                                        main.post(SpeechStream.this::completeFinishing);
                                    } else {
                                        stopInternal();
                                        reportError(
                                                "STREAM_CLOSED",
                                                "Sarvam closed the speech connection ("
                                                        + code
                                                        + ").");
                                    }
                                }
                            });
        } catch (IllegalArgumentException failure) {
            stopInternal();
            reportError("STREAM_CONFIG", "The Sarvam speech endpoint configuration is invalid.");
        }
    }

    private String cloudUrl() {
        String endpoint =
                config.endpoint.isEmpty()
                        ? "wss://api.sarvam.ai/speech-to-text-realtime/ws"
                        : config.endpoint;
        okhttp3.HttpUrl url = new Request.Builder().url(endpoint).build().url();
        String host = url.host();
        boolean loopback = host.equals("localhost") || host.equals("127.0.0.1");
        if (!endpoint.startsWith("wss://")
                && !(BuildConfig.DEBUG && loopback && endpoint.startsWith("ws://"))) {
            throw new IllegalArgumentException("Expected a secure WebSocket URL");
        }
        return url.newBuilder()
                .setQueryParameter("language_code", config.language)
                .setQueryParameter("model", "saaras:v4")
                .setQueryParameter("stream_type", "fast")
                .setQueryParameter("encoding", "linear16")
                .setQueryParameter("sample_rate", Integer.toString(RATE))
                .setQueryParameter("mode", "codemix")
                .setQueryParameter("silence_duration_ms", "350")
                .setQueryParameter("return_timestamps", "true")
                .build()
                .toString()
                .replaceFirst("^http", "ws");
    }

    private synchronized void startAudioCapture(final WebSocket ws) {
        if (!running.get() || finishing || recorder != null) return;
        int min =
                AudioRecord.getMinBufferSize(
                        RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        if (min == AudioRecord.ERROR || min == AudioRecord.ERROR_BAD_VALUE) {
            stopInternal();
            reportError(
                    "MIC_UNAVAILABLE",
                    "This device does not expose a compatible microphone input.");
            return;
        }
        int bufferBytes = Math.max(min, PACKET_BYTES * 2);
        try {
            AudioRecord ar =
                    new AudioRecord(
                            MediaRecorder.AudioSource.VOICE_RECOGNITION,
                            RATE,
                            AudioFormat.CHANNEL_IN_MONO,
                            AudioFormat.ENCODING_PCM_16BIT,
                            bufferBytes);
            if (ar.getState() != AudioRecord.STATE_INITIALIZED) {
                ar.release();
                stopInternal();
                reportError("MIC_UNAVAILABLE", "The microphone could not be initialized.");
                return;
            }
            recorder = ar;
            ar.startRecording();
            if (ar.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                stopInternal();
                reportError("MIC_UNAVAILABLE", "The microphone did not start recording.");
                return;
            }
            audioOriginElapsedMs = android.os.SystemClock.elapsedRealtime();
            audioOriginSet.set(false);
            new Thread(() -> captureLoop(ar, ws), "SarvamAudioCapture").start();
            main.post(
                    () -> {
                        if (running.get()) listener.onReady();
                    });
        } catch (SecurityException e) {
            stopInternal();
            reportError("MIC_PERMISSION", "Microphone access was denied by Android.");
        } catch (Exception e) {
            stopInternal();
            reportError("MIC_UNAVAILABLE", "Could not start microphone capture: " + safeMessage(e));
        }
    }

    private void updateAudioOrigin(AudioRecord ar) {
        if (audioOriginSet.get()) return;
        try {
            AudioTimestamp ts = new AudioTimestamp();
            if (ar.getTimestamp(ts, AudioTimestamp.TIMEBASE_BOOTTIME) == AudioRecord.SUCCESS) {
                audioOriginElapsedMs =
                        (ts.nanoTime / 1_000_000L) - (ts.framePosition * 1000L / RATE);
                audioOriginSet.set(true);
            }
        } catch (RuntimeException ignored) {
            // Keep the recorder start clock if a native timestamp is unavailable.
        }
    }

    private void captureLoop(AudioRecord ar, WebSocket ws) {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO);
        byte[] packet = new byte[PACKET_BYTES];
        while (running.get() && !finishing && recorder == ar) {
            int n = ar.read(packet, 0, packet.length, AudioRecord.READ_BLOCKING);
            if (n < 0) {
                if (running.get() && !finishing) {
                    stopInternal();
                    reportError("MIC_READ", "Microphone capture stopped unexpectedly (" + n + ").");
                }
                break;
            }
            if (n == 0) continue;
            if (!running.get() || finishing) break;
            updateAudioOrigin(ar);
            // Capture can arrive in bursts after initialization. Bound the socket's in-flight
            // writes without holding, batching, or pacing packets in the app.
            if (ws.queueSize() >= MAX_TRANSPORT_BACKLOG_BYTES) {
                if (running.get() && !finishing) {
                    stopInternal();
                    reportError(
                            "STREAM_BACKPRESSURE",
                            "Speech connection is too slow to accept live audio.");
                }
                break;
            }
            String audio = Base64.encodeToString(packet, 0, n, Base64.NO_WRAP);
            if (!ws.send("{\"event\":\"audio_input\",\"audio\":\"" + audio + "\"}")) {
                if (running.get() && !finishing) {
                    stopInternal();
                    reportError(
                            "STREAM_SEND", "Speech connection stopped accepting microphone audio.");
                }
                break;
            }
        }
    }

    private void handleCloudMessage(WebSocket ws, String raw) {
        if (!running.get()) return;
        try {
            JSONObject event = new JSONObject(raw);
            switch (event.optString("event")) {
                case "session.begin" -> startAudioCapture(ws);
                case "transcript.partial", "transcript.final" -> {
                    String text = event.optString("text").trim();
                    boolean isFinal = event.optString("event").equals("transcript.final");
                    double endSeconds = event.optDouble("end_s", -1);
                    long end =
                            isFinal && endSeconds >= 0 && Double.isFinite(endSeconds)
                                    ? audioOriginElapsedMs + Math.round(endSeconds * 1000)
                                    : -1;
                    if (isFinal || !text.isEmpty()) {
                        deliverResult(text, isFinal, end, event.optString("language"));
                    }
                }
                case "session.end" -> {
                    if (finishing) main.post(this::completeFinishing);
                }
                case "error" -> {
                    if (event.optBoolean("is_fatal", true)) {
                        stopInternal();
                        reportError(
                                "SARVAM_ERROR",
                                "Sarvam speech error: " + event.optString("code", "unknown"));
                    }
                }
                default -> {}
            }
        } catch (JSONException ignored) {
            // An unrelated provider message does not interrupt capture.
        }
    }

    private void startPlatformRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            running.set(false);
            reportError(
                    "SPEECH_UNAVAILABLE",
                    "No cloud speech credentials are configured and Android speech recognition is"
                            + " unavailable on this device.");
            return;
        }
        try {
            SpeechRecognizer sr = SpeechRecognizer.createSpeechRecognizer(context);
            recognizer = sr;
            sr.setRecognitionListener(
                    new RecognitionListener() {
                        @Override
                        public void onReadyForSpeech(Bundle params) {
                            if (running.get()) listener.onReady();
                        }

                        @Override
                        public void onBeginningOfSpeech() {}

                        @Override
                        public void onRmsChanged(float rmsdB) {}

                        @Override
                        public void onBufferReceived(byte[] buffer) {}

                        @Override
                        public void onEndOfSpeech() {}

                        @Override
                        public void onError(int error) {
                            if (!running.get()) return;
                            if (finishing) {
                                completeFinishing();
                                return;
                            }
                            if (error == SpeechRecognizer.ERROR_NO_MATCH
                                    || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                                main.postDelayed(() -> restartPlatformRecognizer(), 100);
                            } else {
                                stopInternal();
                                reportError("SPEECH_RECOGNIZER_" + error, recognizerError(error));
                            }
                        }

                        @Override
                        public void onResults(Bundle results) {
                            platformResult(results, true);
                        }

                        @Override
                        public void onPartialResults(Bundle results) {
                            platformResult(results, false);
                        }

                        @Override
                        public void onEvent(int eventType, Bundle params) {}
                    });
            sr.startListening(platformIntent());
        } catch (Exception e) {
            stopInternal();
            reportError(
                    "SPEECH_UNAVAILABLE",
                    "Android speech recognition could not start: " + safeMessage(e));
        }
    }

    private void platformResult(Bundle bundle, boolean isFinal) {
        if (!running.get()) return;
        ArrayList<String> matches =
                bundle == null
                        ? null
                        : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches != null && !matches.isEmpty()) {
            deliverResult(matches.get(0).trim(), isFinal, -1, "");
        }
        if (isFinal)
            main.post(finishing ? this::completeFinishing : this::restartPlatformRecognizer);
    }

    private Intent platformIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(
                RecognizerIntent.EXTRA_LANGUAGE,
                !"auto".equals(config.language)
                        ? config.language
                        : Locale.getDefault().toLanguageTag());
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        return intent;
    }

    private void restartPlatformRecognizer() {
        if (!running.get() || finishing || recognizer == null) return;
        try {
            recognizer.startListening(platformIntent());
        } catch (Exception e) {
            stopInternal();
            reportError(
                    "SPEECH_RECOGNIZER", "Android speech recognition stopped: " + safeMessage(e));
        }
    }

    /** Stop recording and allow the server to finalize a setup dictation. */
    synchronized void finish() {
        if (!running.get() || finishing) return;
        finishing = true;
        releaseAudio();
        main.postDelayed(finishTimeout, 3000);
        if (socket != null) socket.send("{\"event\":\"end\"}");
        else if (recognizer != null) recognizer.stopListening();
        else main.post(this::completeFinishing);
    }

    private void completeFinishing() {
        if (!finishing) return;
        stop();
        listener.onFinished();
    }

    synchronized void stop() {
        if (!running.getAndSet(false)) return;
        main.removeCallbacks(finishTimeout);
        WebSocket ws = socket;
        socket = null;
        if (ws != null) {
            if (!finishing) ws.send("{\"event\":\"end\"}");
            ws.close(1000, "client stop");
        }
        finishing = false;
        releaseAudio();
        SpeechRecognizer sr = recognizer;
        recognizer = null;
        if (sr != null) {
            sr.cancel();
            sr.destroy();
        }
    }

    private void releaseAudio() {
        AudioRecord ar = recorder;
        recorder = null;
        if (ar != null) {
            try {
                if (ar.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) ar.stop();
            } finally {
                ar.release();
            }
        }
    }

    private void stopInternal() {
        stop();
    }

    @Override
    public void close() {
        stop();
        http.dispatcher().executorService().shutdown();
        http.connectionPool().evictAll();
    }

    private void deliverResult(String text, boolean isFinal, long endTime, String language) {
        main.post(
                () -> {
                    if (!running.get()) return;
                    if (!language.isEmpty()) listener.onDetectedLanguage(language);
                    listener.onResult(text, isFinal, endTime);
                });
    }

    private void reportError(String code, String message) {
        main.post(() -> listener.onError(code, message));
    }

    private static String safeMessage(Throwable t) {
        return t.getMessage() == null ? t.getClass().getSimpleName() : t.getMessage();
    }

    private static String recognizerError(int e) {
        switch (e) {
            case SpeechRecognizer.ERROR_AUDIO:
                return "Android speech recognizer could not access microphone audio.";
            case SpeechRecognizer.ERROR_CLIENT:
                return "Android speech recognition client failed.";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "Android denied microphone permission to speech recognition.";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "Android speech recognition network connection failed.";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "No speech was recognized.";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "Android speech recognizer is busy.";
            case SpeechRecognizer.ERROR_SERVER:
                return "Android speech recognition service failed.";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "No speech was heard before the timeout.";
            default:
                return "Android speech recognition failed (" + e + ").";
        }
    }
}
