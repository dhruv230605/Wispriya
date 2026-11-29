package com.wispriya.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.io.File;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

final class AlertOutput {
    static final int LISTENING_ID = 1;
    private static final String MONITOR_CHANNEL = "listening";
    private static final String ALERT_CHANNEL = "announcement_alerts";
    private final Context context;
    private final NotificationManager notifications;
    private final AudioManager audio;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String, File> speechFiles = new HashMap<>();
    private TextToSpeech tts;
    private boolean ttsReady;
    private String waitingText;
    private String waitingLanguage;
    private MediaPlayer player;
    private File playbackFile;
    private int activeDeviceId = -1;
    private int speechSerial;

    AlertOutput(Context context) {
        this.context = context;
        notifications = context.getSystemService(NotificationManager.class);
        audio = context.getSystemService(AudioManager.class);
        NotificationChannel monitor =
                new NotificationChannel(
                        MONITOR_CHANNEL, "Listening", NotificationManager.IMPORTANCE_LOW);
        monitor.setShowBadge(false);
        monitor.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        NotificationChannel alerts =
                new NotificationChannel(
                        ALERT_CHANNEL, "Announcement alerts", NotificationManager.IMPORTANCE_HIGH);
        alerts.setSound(null, null);
        alerts.enableVibration(false);
        alerts.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        notifications.createNotificationChannel(monitor);
        notifications.createNotificationChannel(alerts);
        audio.registerAudioDeviceCallback(
                new AudioDeviceCallback() {
                    @Override
                    public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
                        for (AudioDeviceInfo device : removedDevices) {
                            if (device.getId() == activeDeviceId) stopPlayback();
                        }
                    }
                },
                main);
    }

    private PendingIntent openApp(int code) {
        return PendingIntent.getActivity(
                context,
                code,
                new Intent(context, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    Notification listeningNotification() {
        PendingIntent stop =
                PendingIntent.getService(
                        context,
                        LISTENING_ID,
                        new Intent(context, ListeningService.class)
                                .setAction(ListeningService.STOP),
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(context, MONITOR_CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("Wispriya is listening")
                .setContentText("Microphone is on")
                .setContentIntent(openApp(LISTENING_ID))
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "Stop listening", stop).build())
                .build();
    }

    long vibrate() {
        Vibrator vibrator = context.getSystemService(Vibrator.class);
        if (vibrator == null || !vibrator.hasVibrator()) return -1;
        long requestedAt = SystemClock.elapsedRealtime();
        vibrator.vibrate(
                VibrationEffect.createWaveform(new long[] {0, 120, 80, 180}, -1),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        return requestedAt;
    }

    void post(Session.Alert alert, boolean update) {
        Notification publicView =
                new Notification.Builder(context, ALERT_CHANNEL)
                        .setSmallIcon(R.drawable.ic_notification)
                        .setContentTitle("Wispriya")
                        .setContentText(
                                alert.sensitive
                                        ? alert.publicMessage
                                        : "An announcement needs your attention")
                        .build();
        Notification.Builder notice =
                new Notification.Builder(context, ALERT_CHANNEL)
                        .setSmallIcon(R.drawable.ic_notification)
                        .setContentTitle(alert.demo ? "Wispriya · Demo" : "Wispriya")
                        .setContentText(alert.message)
                        .setStyle(new Notification.BigTextStyle().bigText(alert.message))
                        .setVisibility(Notification.VISIBILITY_PRIVATE)
                        .setPublicVersion(publicView)
                        .setContentIntent(openApp(alert.id))
                        .setAutoCancel(true)
                        .setOnlyAlertOnce(update)
                        .setCategory(Notification.CATEGORY_STATUS);
        if (notifications.areNotificationsEnabled()) notifications.notify(alert.id, notice.build());
    }

    void speak(String text, String language) {
        if (headset() == null || text == null || text.trim().isEmpty()) return;
        if (ttsReady) {
            synthesize(text, language);
            return;
        }
        waitingText = text;
        waitingLanguage = language;
        if (tts != null) return;
        tts =
                new TextToSpeech(
                        context,
                        status ->
                                main.post(
                                        () -> {
                                            if (status != TextToSpeech.SUCCESS) {
                                                tts.shutdown();
                                                tts = null;
                                                return;
                                            }
                                            ttsReady = true;
                                            tts.setOnUtteranceProgressListener(
                                                    new UtteranceProgressListener() {
                                                        @Override
                                                        public void onStart(String id) {}

                                                        @Override
                                                        public void onDone(String id) {
                                                            main.post(() -> play(id));
                                                        }

                                                        @Override
                                                        public void onError(String id) {
                                                            main.post(() -> discard(id));
                                                        }

                                                        @Override
                                                        public void onStop(
                                                                String id, boolean interrupted) {
                                                            main.post(() -> discard(id));
                                                        }
                                                    });
                                            String pendingText = waitingText;
                                            String pendingLanguage = waitingLanguage;
                                            waitingText = waitingLanguage = null;
                                            if (pendingText != null)
                                                synthesize(pendingText, pendingLanguage);
                                        }));
    }

    void stopSpeech() {
        waitingText = waitingLanguage = null;
        speechSerial++;
        if (ttsReady) tts.stop();
        stopPlayback();
    }

    private void synthesize(String text, String language) {
        if (headset() == null) return;
        if (tts.setLanguage(Locale.forLanguageTag(language)) < TextToSpeech.LANG_AVAILABLE) return;
        String id = Integer.toString(++speechSerial);
        try {
            File file = File.createTempFile("spoken-", ".wav", context.getCacheDir());
            speechFiles.put(id, file);
            if (tts.synthesizeToFile(text, new Bundle(), file, id) != TextToSpeech.SUCCESS)
                discard(id);
        } catch (IOException ignored) {
            // The on-screen alert and vibration still work when speech cannot be generated.
        }
    }

    private void play(String id) {
        File file = speechFiles.remove(id);
        if (file == null) return;
        AudioDeviceInfo output = headset();
        if (output == null || !id.equals(Integer.toString(speechSerial))) {
            file.delete();
            return;
        }
        stopPlayback();
        MediaPlayer next = new MediaPlayer();
        try {
            next.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build());
            if (!next.setPreferredDevice(output)) {
                next.release();
                file.delete();
                return;
            }
            next.setDataSource(file.getAbsolutePath());
            player = next;
            playbackFile = file;
            activeDeviceId = output.getId();
            next.addOnRoutingChangedListener(
                    router -> {
                        if (player != next) return;
                        AudioDeviceInfo routed = next.getRoutedDevice();
                        if (routed == null || routed.getId() != output.getId()) {
                            stopPlayback();
                        } else {
                            next.setVolume(1, 1);
                        }
                    },
                    main);
            next.setOnPreparedListener(
                    ready -> {
                        if (player == ready) {
                            ready.setVolume(0, 0);
                            ready.start();
                        }
                        file.delete();
                    });
            next.setOnCompletionListener(
                    done -> {
                        if (player == done) stopPlayback();
                        file.delete();
                    });
            next.setOnErrorListener(
                    (failed, what, extra) -> {
                        if (player == failed) stopPlayback();
                        file.delete();
                        return true;
                    });
            next.prepareAsync();
        } catch (IOException | RuntimeException failure) {
            if (player == next) stopPlayback();
            else next.release();
            file.delete();
        }
    }

    private void stopPlayback() {
        MediaPlayer previous = player;
        player = null;
        activeDeviceId = -1;
        if (previous != null) previous.release();
        if (playbackFile != null) playbackFile.delete();
        playbackFile = null;
    }

    private void discard(String id) {
        File file = speechFiles.remove(id);
        if (file != null) file.delete();
    }

    private AudioDeviceInfo headset() {
        for (AudioDeviceInfo device : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            switch (device.getType()) {
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                case AudioDeviceInfo.TYPE_BLE_HEADSET:
                case AudioDeviceInfo.TYPE_HEARING_AID:
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                case AudioDeviceInfo.TYPE_USB_HEADSET:
                    return device;
                default:
                    break;
            }
        }
        return null;
    }
}
