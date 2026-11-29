package com.wispriya.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class Session {
    private static final long DUPLICATE_WINDOW_MS = 60_000;
    private static final long CORRECTION_WINDOW_MS = 120_000;
    private static final int HISTORY_LIMIT = 40;

    final AlertOutput output;
    final List<Alert> alerts = new ArrayList<>();
    Agents.Profile profile;
    String error = "";
    String clarification = "";
    boolean listening;
    boolean streamReady;
    boolean vibration;
    boolean spoken;

    private final Context context;
    private final SharedPreferences settings;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService live = Executors.newCachedThreadPool();
    private final ExecutorService setups = Executors.newSingleThreadExecutor();
    private final List<Runnable> observers = new ArrayList<>();
    private final Map<Integer, Long> appliedSequences = new HashMap<>();
    private final Map<String, String> lastStatus = new HashMap<>();
    private final Runnable checkUntilStopped = this::checkStatus;
    private long sessionGeneration;
    private long utterance;
    private long updateSequence;
    private long profileRevision;
    private int nextAlertId = 100;
    private String lastTranscript = "";

    static Session get(Context context) {
        return ((WispriyaApplication) context.getApplicationContext()).session();
    }

    Session(Context context) {
        this.context = context;
        settings = context.getSharedPreferences("preferences", Context.MODE_PRIVATE);
        profile =
                new Agents.Profile(
                        settings.getString("language", "en"), Collections.emptyMap(), "");
        vibration = settings.getBoolean("vibration", true);
        spoken = settings.getBoolean("spoken", false);
        output = new AlertOutput(context);
    }

    void observe(Runnable listener) {
        if (!observers.contains(listener)) observers.add(listener);
        listener.run();
    }

    void removeObserver(Runnable listener) {
        observers.remove(listener);
    }

    private void changed() {
        for (Runnable listener : new ArrayList<>(observers)) listener.run();
    }

    void start() {
        if (listening) return;
        error = "";
        listening = true;
        streamReady = false;
        sessionGeneration++;
        utterance++;
        lastTranscript = "";
        try {
            context.startForegroundService(new Intent(context, ListeningService.class));
            checkStatus();
        } catch (RuntimeException failure) {
            listening = false;
            error = "Couldn't start the microphone. Check permissions and try again.";
        }
        changed();
    }

    void stop() {
        if (!listening) return;
        listening = false;
        sessionGeneration++;
        main.removeCallbacks(checkUntilStopped);
        context.stopService(new Intent(context, ListeningService.class));
        changed();
    }

    void streamReady(long generation) {
        if (listening && generation == sessionGeneration && !streamReady) {
            streamReady = true;
            changed();
        }
    }

    long generation() {
        return sessionGeneration;
    }

    void streamClosed(long generation) {
        if (!listening || generation != sessionGeneration) return;
        listening = false;
        sessionGeneration++;
        main.removeCallbacks(checkUntilStopped);
        changed();
    }

    void streamIssue(long generation, String message) {
        main.post(
                () -> {
                    if (generation != sessionGeneration || !listening) return;
                    error = message;
                    stop();
                });
    }

    void setup(String text, Uri photo, boolean dictated) {
        setup(text, photo, dictated, "");
    }

    void setup(String text, Uri photo, boolean dictated, String detectedLanguage) {
        String input = text == null ? "" : text.trim();
        if (input.isEmpty() && photo == null) return;
        setups.execute(
                () -> {
                    Agents.Profile previous = profileSnapshot();
                    Agents.SetupResult result;
                    try {
                        Agents.Profile base = previous;
                        if (dictated
                                && detectedLanguage != null
                                && !detectedLanguage.isEmpty()
                                && !Locale.forLanguageTag(detectedLanguage)
                                        .getLanguage()
                                        .isEmpty()) {
                            base =
                                    new Agents.Profile(
                                            detectedLanguage,
                                            previous.identifiers,
                                            previous.notes,
                                            previous.style);
                        }
                        result = Agents.setup(context, base, input, photo, dictated);
                        if (base != previous) {
                            result =
                                    new Agents.SetupResult(
                                            new Agents.Profile(
                                                    base.language,
                                                    result.profile.identifiers,
                                                    result.profile.notes,
                                                    result.profile.style),
                                            result.clarification);
                        }
                    } catch (RuntimeException failure) {
                        result =
                                new Agents.SetupResult(
                                        previous, "Couldn't read the context. Enter it again.");
                    } finally {
                        deleteCameraFile(photo);
                    }
                    Agents.SetupResult ready = result;
                    main.post(
                            () -> {
                                profile =
                                        !profile.language.equals(previous.language)
                                                ? new Agents.Profile(
                                                        profile.language,
                                                        ready.profile.identifiers,
                                                        ready.profile.notes,
                                                        profile.style)
                                                : ready.profile;
                                profileRevision++;
                                clarification =
                                        ready.clarification == null ? "" : ready.clarification;
                                settings.edit().putString("language", profile.language).apply();
                                changed();
                                if (listening) checkStatus();
                            });
                });
    }

    private Agents.Profile profileSnapshot() {
        if (Looper.myLooper() == Looper.getMainLooper()) return profile;
        java.util.concurrent.FutureTask<Agents.Profile> snapshot =
                new java.util.concurrent.FutureTask<>(() -> profile);
        main.post(snapshot);
        try {
            return snapshot.get();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return new Agents.Profile("en", Collections.emptyMap(), "");
        } catch (java.util.concurrent.ExecutionException failure) {
            throw new IllegalStateException(failure);
        }
    }

    private void deleteCameraFile(Uri photo) {
        if (photo == null || !(context.getPackageName() + ".photos").equals(photo.getAuthority()))
            return;
        String path = photo.getLastPathSegment();
        if (path == null || !path.equals(new File(path).getName())) return;
        new File(new File(context.getCacheDir(), "photos"), path).delete();
    }

    void setLanguage(String language) {
        profile = new Agents.Profile(language, profile.identifiers, profile.notes, profile.style);
        profileRevision++;
        settings.edit().putString("language", language).apply();
        changed();
    }

    void setVibration(boolean enabled) {
        vibration = enabled;
        settings.edit().putBoolean("vibration", enabled).apply();
        changed();
    }

    void setSpoken(boolean enabled) {
        spoken = enabled;
        if (!enabled) output.stopSpeech();
        settings.edit().putBoolean("spoken", enabled).apply();
        changed();
    }

    void transcript(long generation, String text, boolean isFinal, long speechEndElapsedMs) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            main.post(() -> transcript(generation, text, isFinal, speechEndElapsedMs));
            return;
        }
        if (generation != sessionGeneration || !listening) return;
        if (!error.isEmpty()) {
            error = "";
            changed();
        }
        long segment = utterance;
        if (isFinal) utterance++;
        String usable = text.trim();
        String normalized = normalize(usable);
        boolean same = normalized.equals(lastTranscript);
        lastTranscript = isFinal ? "" : normalized;
        if (usable.isEmpty() || same) return;
        interpret(profile, usable, speechEndElapsedMs, segment, generation, false, null);
    }

    void demo(int scenario) {
        Map<String, String> exampleIds = new HashMap<>();
        exampleIds.put("name", "Rahul");
        exampleIds.put("token", "46");
        Agents.Profile example =
                new Agents.Profile(
                        profile.language,
                        exampleIds,
                        "Waiting for blood collection",
                        profile.style);
        boolean crossLanguage = Locale.forLanguageTag(profile.language).getLanguage().equals("pa");
        String text =
                switch (scenario) {
                    case 0 -> "Rahul, dinner’s ready.";
                    case 1 ->
                            crossLanguage
                                    ? "खून का नमूना देने के लिए इंतजार कर रहे सभी लोग, काउंटर 3 पर"
                                            + " जाएँ।"
                                    : "Everyone waiting for blood collection, please move to"
                                            + " counter 3.";
                    default -> "Token 46, please go to bay [inaudible].";
                };
        interpret(example, text, -1, -1, -1, true, null);
    }

    void resend(int id, String text) {
        if (text == null || text.trim().isEmpty()) return;
        Alert unresolved = findAlert(id);
        if (unresolved == null || unresolved.unclear.isEmpty()) return;
        interpret(
                unresolved.context,
                text.trim(),
                -1,
                unresolved.utterance,
                -1,
                unresolved.demo,
                unresolved);
    }

    void replay(int id) {
        Alert alert = findAlert(id);
        if (alert != null && spoken) output.speak(alert.message, alert.context.language);
    }

    private void interpret(
            Agents.Profile current,
            String text,
            long speechEndElapsedMs,
            long segment,
            long generation,
            boolean demo,
            Alert requested) {
        Alert pending = requested != null ? requested : (demo ? null : outstanding(false));
        String unresolved = pending == null ? "" : pending.transcript;
        long sequence = ++updateSequence;
        live.execute(
                () -> {
                    Agents.Decision decision;
                    try {
                        decision = Agents.interpret(current, text, unresolved, demo);
                    } catch (RuntimeException failure) {
                        return;
                    }
                    main.post(
                            () -> {
                                if (generation >= 0
                                        && (generation != sessionGeneration || !listening)) return;
                                if (requested != null && requested.unclear.isEmpty()) return;
                                if (!decision.relevant) {
                                    if (requested != null) {
                                        requested.resendHint = "That detail is still unclear.";
                                        changed();
                                    }
                                    return;
                                }
                                if (requested != null && !requested.key.equals(decision.key)) {
                                    requested.resendHint =
                                            "Send the missing detail for this announcement.";
                                    changed();
                                    return;
                                }
                                Alert target = requested;
                                if (target == null
                                        && pending != null
                                        && pending.key.equals(decision.key)
                                        && decision.unclear.isEmpty()) target = pending;
                                apply(
                                        decision,
                                        current,
                                        text,
                                        speechEndElapsedMs,
                                        segment,
                                        sequence,
                                        demo,
                                        target,
                                        requested != null);
                            });
                });
    }

    private void apply(
            Agents.Decision decision,
            Agents.Profile current,
            String transcript,
            long speechEndElapsedMs,
            long segment,
            long sequence,
            boolean demo,
            Alert target,
            boolean silent) {
        long now = SystemClock.elapsedRealtime();
        if (target == null && !demo) {
            for (Alert existing : alerts) {
                if (existing.demo != demo
                        || !existing.key.equals(decision.key)
                        || now - existing.createdAt > DUPLICATE_WINDOW_MS) continue;
                boolean sameSegment = segment >= 0 && segment == existing.utterance;
                boolean sameAction = normalize(existing.action).equals(normalize(decision.action));
                boolean sameText = normalize(existing.transcript).equals(normalize(transcript));
                boolean sameUnclear =
                        !decision.unclear.isEmpty() && existing.unclear.equals(decision.unclear);
                if (sameSegment
                        || sameText
                        || (sameAction && (!decision.action.isEmpty() || sameUnclear))) {
                    target = existing;
                    break;
                }
            }
        }
        if (target != null) {
            if (sequence <= appliedSequences.getOrDefault(target.id, 0L)) return;
            appliedSequences.put(target.id, sequence);
            if (target.unclear.isEmpty() && !decision.unclear.isEmpty()) return;
            boolean unchanged =
                    decision.message.equals(target.message)
                            && decision.unclear.equals(target.unclear);
            if (unchanged) return;
            target.update(decision, transcript);
            output.post(target, true);
            changed();
            return;
        }
        if (silent) return;
        long requestedAt = vibration ? output.vibrate() : -1;
        long latency =
                speechEndElapsedMs >= 0 && requestedAt >= speechEndElapsedMs
                        ? requestedAt - speechEndElapsedMs
                        : -1;
        Alert created =
                new Alert(
                        nextAlertId++, decision, current, transcript, segment, demo, now, latency);
        appliedSequences.put(created.id, sequence);
        alerts.add(0, created);
        if (alerts.size() > HISTORY_LIMIT) {
            Alert removed = alerts.remove(alerts.size() - 1);
            appliedSequences.remove(removed.id);
        }
        output.post(created, false);
        if (spoken) output.speak(created.message, current.language);
        if (latency >= 0)
            Log.i("WispriyaLatency", "speech_segment_end_to_vibrate_request_ms=" + latency);
        changed();
    }

    private static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFKC)
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{M}\\p{N}]+", " ")
                .trim();
    }

    private Alert outstanding(boolean demo) {
        long now = SystemClock.elapsedRealtime();
        for (Alert alert : alerts) {
            if (alert.demo == demo
                    && !alert.unclear.isEmpty()
                    && now - alert.createdAt < CORRECTION_WINDOW_MS) return alert;
        }
        return null;
    }

    private Alert findAlert(int id) {
        for (Alert alert : alerts) if (alert.id == id) return alert;
        return null;
    }

    private void checkStatus() {
        main.removeCallbacks(checkUntilStopped);
        if (!listening || "[]".equals(BuildConfig.STATUS_SOURCES)) return;
        long generation = sessionGeneration;
        long revision = profileRevision;
        Agents.Profile current = profile;
        main.postDelayed(checkUntilStopped, 60_000);
        Agents.checkStatus(
                current,
                decision ->
                        main.post(
                                () -> {
                                    if (listening
                                            && generation == sessionGeneration
                                            && revision == profileRevision
                                            && decision.relevant) {
                                        String signature =
                                                decision.message + "\n" + decision.action;
                                        if (!signature.equals(
                                                lastStatus.put(decision.key, signature))) {
                                            apply(
                                                    decision,
                                                    current,
                                                    decision.evidence,
                                                    -1,
                                                    -1,
                                                    ++updateSequence,
                                                    false,
                                                    null,
                                                    false);
                                        }
                                    }
                                }));
    }

    static final class Alert {
        final int id;
        final String key;
        final boolean demo;
        final Agents.Profile context;
        final long createdAt;
        final long latencyMs;
        final long utterance;
        final String originalEvidence;
        boolean sensitive;
        String transcript;
        String message;
        String evidence;
        String action;
        String unclear;
        String publicMessage;
        String resendHint = "";

        Alert(
                int id,
                Agents.Decision decision,
                Agents.Profile context,
                String transcript,
                long utterance,
                boolean demo,
                long createdAt,
                long latencyMs) {
            this.id = id;
            this.key = decision.key;
            this.context = context;
            this.utterance = utterance;
            this.demo = demo;
            this.createdAt = createdAt;
            this.latencyMs = latencyMs;
            update(decision, transcript);
            originalEvidence = evidence;
        }

        void update(Agents.Decision decision, String transcript) {
            this.transcript = transcript;
            message = decision.message;
            evidence = decision.evidence;
            action = decision.action;
            unclear = decision.unclear;
            sensitive = decision.sensitive;
            if (sensitive) {
                String value = context.identifiers.getOrDefault("passport", "");
                if (!value.isEmpty()) {
                    String exact = java.util.regex.Pattern.quote(value);
                    String compact = value.replaceAll("[^\\p{L}\\p{N}]", "");
                    String spaced = String.join("[\\s-]*", compact.split("(?!^)"));
                    String privateId =
                            compact.isEmpty()
                                    ? "(?iu)" + exact
                                    : "(?iu)(?:" + exact + "|" + spaced + ")";
                    message = message.replaceAll(privateId, "••••");
                    evidence = evidence.replaceAll(privateId, "••••");
                    action = action.replaceAll(privateId, "••••");
                }
            }
            publicMessage =
                    !key.equals("passport")
                            ? "An announcement needs your attention"
                            : switch (Locale.forLanguageTag(context.language).getLanguage()) {
                                case "pa" -> "ਤੁਹਾਡਾ ਪਾਸਪੋਰਟ ਨੰਬਰ ਬੁਲਾਇਆ ਗਿਆ ਹੈ।";
                                case "hi" -> "आपका पासपोर्ट नंबर पुकारा गया।";
                                default -> "Your passport number was called";
                            };
            resendHint = "";
        }
    }
}
