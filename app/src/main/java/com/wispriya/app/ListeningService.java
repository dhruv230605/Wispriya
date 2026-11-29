package com.wispriya.app;

import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

public final class ListeningService extends Service {
    static final String STOP = "com.wispriya.app.STOP_LISTENING";
    private SpeechStream stream;
    private long generation = -1;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Session session = Session.get(this);
        if (intent != null && STOP.equals(intent.getAction())) {
            session.stop();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (stream != null) return START_NOT_STICKY;
        generation = session.generation();
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                startForeground(
                        AlertOutput.LISTENING_ID,
                        session.output.listeningNotification(),
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            } else {
                startForeground(AlertOutput.LISTENING_ID, session.output.listeningNotification());
            }
            stream =
                    new SpeechStream(
                            this,
                            new SpeechStream.Listener() {
                                @Override
                                public void onReady() {
                                    session.streamReady(generation);
                                }

                                @Override
                                public void onResult(
                                        String text, boolean isFinal, long speechEndElapsedMs) {
                                    session.transcript(
                                            generation, text, isFinal, speechEndElapsedMs);
                                }

                                @Override
                                public void onError(String code, String message) {
                                    session.streamIssue(generation, message);
                                }
                            },
                            SpeechStream.Config.fromBuildConfig());
            stream.start();
        } catch (RuntimeException failure) {
            session.streamIssue(generation, "Couldn't open the microphone. Try starting again.");
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (stream != null) stream.close();
        Session.get(this).streamClosed(generation);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
