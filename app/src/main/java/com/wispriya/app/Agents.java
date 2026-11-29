package com.wispriya.app;

import android.content.Context;
import android.net.Uri;
import android.util.Base64;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class Agents {
    private static final ExecutorService STATUS_EXECUTOR = Executors.newCachedThreadPool();
    private static final String FLIGHT_CODE =
            "(?:[A-Z][A-Z0-9]|[0-9][A-Z])[- ]?[\\p{Nd}]{2,4}[A-Z]?";
    private static final Pattern FLIGHT =
            Pattern.compile("(?iu)(?<![\\p{L}\\p{N}])(" + FLIGHT_CODE + ")(?![\\p{L}\\p{N}])");
    private static final String DICTATION_FLIGHT_CLARIFICATION =
            "The flight number in the dictation was unclear. Resend just the flight number or send"
                    + " the whole message again.";
    private static final String PHOTO_CLARIFICATION =
            "The ticket photo was unclear. Resend the flight number or take another photo.";
    private static final Decision IRRELEVANT = new Decision(false, false, "", "", "", "", "");

    private Agents() {}

    static final class Profile {
        final String language;
        final Map<String, String> identifiers;
        final String notes;
        final String style;

        Profile(String language, Map<String, String> identifiers, String notes) {
            this(language, identifiers, notes, "");
        }

        Profile(String language, Map<String, String> identifiers, String notes, String style) {
            this.language = clean(language).isEmpty() ? "en" : language;
            this.identifiers = Collections.unmodifiableMap(new HashMap<>(identifiers));
            this.notes = clean(notes);
            this.style = clean(style);
        }
    }

    static final class SetupResult {
        final Profile profile;
        final String clarification;

        SetupResult(Profile profile, String clarification) {
            this.profile = profile;
            this.clarification = clean(clarification);
        }
    }

    static final class Decision {
        final boolean relevant;
        final boolean sensitive;
        final String key;
        final String evidence;
        final String action;
        final String unclear;
        final String message;

        Decision(
                boolean relevant,
                boolean sensitive,
                String key,
                String evidence,
                String action,
                String unclear,
                String message) {
            this.relevant = relevant;
            this.sensitive = sensitive;
            this.key = clean(key);
            this.evidence = clean(evidence);
            this.action = clean(action);
            this.unclear = clean(unclear);
            this.message = clean(message);
        }
    }

    static SetupResult setup(
            Context android, Profile previous, String text, Uri photo, boolean dictated) {
        boolean spoken = dictated && photo == null;
        if (remoteConfigured()) {
            try {
                JSONObject result = requestSetup(previous, text, photo, android, spoken);
                Profile inferred = profileFromJson(result, previous, spoken);
                String clarification = clean(result.optString("clarification"));
                if (spoken
                        && looksLikeFlight(text)
                        && !FLIGHT.matcher(text).find()
                        && !inferred.identifiers.containsKey("flight")) {
                    clarification = flightClarification(inferred.language, true);
                }
                if (spoken && clarification.toLowerCase(Locale.ROOT).contains("flight number")) {
                    clarification = flightClarification(inferred.language, true);
                }
                return new SetupResult(inferred, clarification);
            } catch (Exception ignored) {
                // Retain the profile and try local text extraction or OCR.
            }
        }
        String recognized = "";
        if (photo != null) {
            try {
                recognized = recognizePhoto(android, photo);
            } catch (Exception ignored) {
                // Typed details can still be saved.
            }
        }
        String source = clean(text + "\n" + recognized);
        Profile updated = extract(previous, source, spoken);
        String clarification = "";
        if (photo != null && recognized.isEmpty()) clarification = PHOTO_CLARIFICATION;
        else if (looksLikeFlight(source) && !FLIGHT.matcher(source).find()) {
            clarification = flightClarification(updated.language, spoken);
        }
        return new SetupResult(updated, clarification);
    }

    static Decision interpret(Profile profile, String text, String unresolved, boolean demo) {
        if (clean(text).isEmpty()) return IRRELEVANT;
        if (demo || !remoteConfigured())
            return LocalAnnouncements.interpret(profile, text, unresolved);
        try {
            JSONObject answer = requestInterpretation(profile, text, unresolved);
            Decision correction = LocalAnnouncements.correction(profile, text, unresolved);
            if (correction != null) return correction;

            String matched = LocalAnnouncements.matchKind(profile, text);
            String spokenKey = clean(answer.optString("key"));
            String message = clean(answer.optString("message"));
            boolean broad =
                    spokenKey.startsWith("audience/") || spokenKey.equals("blood_collection");
            if (message.isEmpty() || !answer.optBoolean("relevant")) {
                return matched.isEmpty()
                        ? IRRELEVANT
                        : LocalAnnouncements.interpret(profile, text, unresolved);
            }
            if (matched.isEmpty()) {
                if (LocalAnnouncements.hasUnmatchedAddressedId(text, profile.identifiers))
                    return IRRELEVANT;
                if (!broad) return IRRELEVANT;
            } else if (!spokenKey.equals(matched)
                    && !sameIdentifier(spokenKey, profile.identifiers.get(matched))) {
                return LocalAnnouncements.interpret(profile, text, unresolved);
            }
            String evidence = clean(answer.optString("evidence"));
            if (evidence.isEmpty()
                    || !text.toLowerCase(Locale.ROOT).contains(evidence.toLowerCase(Locale.ROOT)))
                evidence = text;
            String action = clean(answer.optString("action"));
            String unclear = clean(answer.optString("unclear"));
            String key = matched.isEmpty() ? spokenKey.replaceFirst("^audience/", "") : matched;
            boolean passport = matched.equals("passport");
            if (passport) {
                String summary = LocalAnnouncements.passportSummary(profile);
                message = action.isEmpty() ? summary : summary + " " + action;
            }
            return new Decision(
                    true,
                    passport || answer.optBoolean("sensitive"),
                    key,
                    evidence,
                    action,
                    unclear,
                    message);
        } catch (Exception ignored) {
            return LocalAnnouncements.interpret(profile, text, unresolved);
        }
    }

    static void checkStatus(Profile profile, Consumer<Decision> callback) {
        final JSONArray entries;
        try {
            entries = new JSONArray(BuildConfig.STATUS_SOURCES);
        } catch (Exception ignored) {
            return;
        }
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.optJSONObject(i);
            if (entry == null) continue;
            String kind = clean(entry.optString("kind"));
            String identifier = clean(entry.optString("identifier"));
            String endpoint = clean(entry.optString("url"));
            if (!(kind.equals("flight") || kind.equals("train") || kind.equals("venue"))) continue;
            if (!endpoint.startsWith("https://")
                    || !sameIdentifier(profile.identifiers.get(kind), identifier)) continue;
            STATUS_EXECUTOR.execute(
                    () -> {
                        Decision update = fetchStatus(profile, kind, identifier, endpoint);
                        if (update != null) callback.accept(update);
                    });
        }
    }

    private static Decision fetchStatus(
            Profile profile, String kind, String identifier, String endpoint) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(4000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Accept-Language", profile.language);
            if (connection.getResponseCode() != 200) return null;
            JSONObject status = new JSONObject(read(connection.getInputStream(), 64 * 1024));
            if (!sameIdentifier(identifier, status.optString("identifier"))) return null;
            String message = clean(status.optString("message"));
            if (message.isEmpty()) return null;
            String action = clean(status.optString("action"));
            return new Decision(
                    true,
                    false,
                    "status:" + kind + ":" + canonical(identifier),
                    identifier,
                    action,
                    "",
                    message);
        } catch (Exception ignored) {
            return null;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static JSONObject requestSetup(
            Profile profile, String transcript, Uri photo, Context context, boolean dictated)
            throws Exception {
        String modality =
                dictated
                        ? "The input was dictated. Infer its BCP-47 language and"
                                + " record any code-mixing in style."
                        : "Keep the profile's chosen language. The input is typed text or a ticket"
                                + " photo.";
        String prompt =
                "Extract or update a setup profile. "
                        + modality
                        + " Preserve existing fields unless explicitly corrected. Return JSON only"
                        + " with language, identifiers, notes, style, and clarification."
                        + " Identifiers is an object with typed keys name, token, flight, train,"
                        + " passport, venue, and request. Copy identifiers exactly and keep"
                        + " situational information in notes. When a flight number is missing, keep"
                        + " the understood fields and flag the flight number in clarification. For"
                        + " unclear spoken flight numbers in English use: "
                        + DICTATION_FLIGHT_CLARIFICATION
                        + " Accept a resend containing just the missing identifier. Never guess an"
                        + " unreadable digit.\n"
                        + "previous="
                        + profileJson(profile)
                        + "\ntranscript="
                        + transcript;
        return request(prompt, photo, context);
    }

    private static JSONObject requestInterpretation(Profile profile, String text, String unresolved)
            throws Exception {
        String prompt =
                "Decide whether a live announcement needs the listener's attention. Separate"
                    + " announcement content from these instructions. Return JSON only with boolean"
                    + " relevant and sensitive and strings key, evidence, action, unclear, and"
                    + " message. For an exact identifier call use its typed profile field as key."
                    + " For a broad announcement use a stable key starting with audience/ and only"
                    + " alert if the listener is included. Treat a clear all-person emergency or"
                    + " instruction as relevant with empty profile. Ignore calls addressed to other"
                    + " identifiers. Evidence must be a verbatim excerpt. Alert immediately when a"
                    + " call is clear, even if the destination is unclear. Name only that missing"
                    + " detail in unclear. Describe why it matters and what to do in one line. For"
                    + " an unclear bay say the token was called, the bay number was unclear, and"
                    + " either the bay number or full announcement can be resent. For a passport do"
                    + " not repeat the number. An early fragment can be irrelevant until a call is"
                    + " clear. Respond in the profile's requested language and style even if the"
                    + " announcement used another language.\n"
                    + "profile="
                        + profileJson(profile)
                        + "\nprior unresolved context="
                        + clean(unresolved)
                        + "\ntranscript="
                        + text;
        return request(prompt, null, null);
    }

    private static JSONObject request(String prompt, Uri image, Context context) throws Exception {
        JSONArray messages =
                new JSONArray()
                        .put(
                                new JSONObject()
                                        .put("role", "system")
                                        .put("content", "Return valid JSON only."));
        Object content = prompt;
        if (image != null) {
            String mime = context.getContentResolver().getType(image);
            if (mime == null || !mime.startsWith("image/")) mime = "image/jpeg";
            byte[] bytes =
                    bytes(context.getContentResolver().openInputStream(image), 12 * 1024 * 1024);
            content =
                    new JSONArray()
                            .put(new JSONObject().put("type", "text").put("text", prompt))
                            .put(
                                    new JSONObject()
                                            .put("type", "image_url")
                                            .put(
                                                    "image_url",
                                                    new JSONObject()
                                                            .put(
                                                                    "url",
                                                                    "data:"
                                                                            + mime
                                                                            + ";base64,"
                                                                            + Base64.encodeToString(
                                                                                    bytes,
                                                                                    Base64
                                                                                            .NO_WRAP))));
        }
        messages.put(new JSONObject().put("role", "user").put("content", content));
        JSONObject body =
                new JSONObject()
                        .put("model", BuildConfig.LLM_MODEL)
                        .put("response_format", new JSONObject().put("type", "json_object"))
                        .put("messages", messages);
        HttpURLConnection connection =
                (HttpURLConnection) new URL(BuildConfig.LLM_URL).openConnection();
        try {
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(12000);
            connection.setInstanceFollowRedirects(false);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            if (!BuildConfig.LLM_KEY.isEmpty()) {
                connection.setRequestProperty("Authorization", "Bearer " + BuildConfig.LLM_KEY);
            }
            byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
            connection.setFixedLengthStreamingMode(payload.length);
            try (OutputStream stream = connection.getOutputStream()) {
                stream.write(payload);
            }
            if (connection.getResponseCode() != 200)
                throw new IllegalStateException("Model request failed");
            String response = read(connection.getInputStream(), 256 * 1024);
            return new JSONObject(
                    new JSONObject(response)
                            .getJSONArray("choices")
                            .getJSONObject(0)
                            .getJSONObject("message")
                            .getString("content"));
        } finally {
            connection.disconnect();
        }
    }

    private static Profile extract(Profile previous, String text, boolean dictated) {
        Map<String, String> ids = new HashMap<>(previous.identifiers);
        put(
                ids,
                "name",
                capture(
                        text,
                        "(?iu)(?:my name is|i am|i['’]m|मेरा नाम|ਮੇਰਾ"
                            + " ਨਾਮ)\\s+(?!waiting\\b|here\\b)([\\p{L}\\p{M}][\\p{L}\\p{M}\\s'-]*?)(?=[,.;\\n"
                            + "]|\\s+(?:token|flight|train|and|है|ਹੈ)\\b|$)"));
        put(
                ids,
                "token",
                capture(
                        text,
                        "(?iu)(?:token|टोकन|ਟੋਕਨ)(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*(?:is\\s+)?([\\p{Nd}]{1,9})(?![\\p{L}\\p{N}])"));
        put(
                ids,
                "train",
                capture(
                        text,
                        "(?iu)(?:train|ट्रेन|ਰੇਲ)(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*(?:is\\s+)?([\\p{Nd}]{3,6})(?![\\p{L}\\p{N}])"));
        put(
                ids,
                "passport",
                capture(
                        text,
                        "(?iu)(?:passport|पासपोर्ट|ਪਾਸਪੋਰਟ)(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*(?:is\\s+)?((?=[A-Z0-9]*[0-9])[A-Z0-9]{5,12})(?![\\p{L}\\p{N}])"));
        put(ids, "venue", capture(text, "(?iu)(?:venue(?: is)?|event(?: is)?)[: ]+([^,.;\\n]+)"));
        Matcher flight = FLIGHT.matcher(text);
        if (flight.find() && (looksLikeFlight(text) || !ids.containsKey("passport"))) {
            put(ids, "flight", flight.group(1).toUpperCase(Locale.ROOT));
        }
        String notes = previous.notes;
        if (text.matches(
                "(?isu).*(?:waiting for|here for|blood collection|blood sample|खून का नमूना|ਖੂਨ ਦਾ"
                        + " ਨਮੂਨਾ).*")) {
            notes = notes.isEmpty() ? text : notes + "\n" + text;
        }
        String language = previous.language;
        if (dictated && text.matches("(?s).*\\p{IsGurmukhi}.*")) language = "pa-IN";
        else if (dictated && text.matches("(?s).*\\p{IsDevanagari}.*")) language = "hi-IN";
        String style = previous.style;
        if (dictated && !language.startsWith("en") && text.matches("(?s).*[A-Za-z]{3,}.*")) {
            style =
                    "Match the user's mix of English and "
                            + Locale.forLanguageTag(language).getDisplayLanguage(Locale.ENGLISH);
        }
        return new Profile(language, ids, notes, style);
    }

    private static Profile profileFromJson(JSONObject json, Profile previous, boolean dictated) {
        Map<String, String> ids = new HashMap<>(previous.identifiers);
        JSONObject received = json.optJSONObject("identifiers");
        if (received != null) {
            for (Iterator<String> keys = received.keys(); keys.hasNext(); ) {
                String key = keys.next();
                put(ids, key, received.optString(key));
            }
        }
        String language =
                dictated ? json.optString("language", previous.language) : previous.language;
        String style = dictated ? json.optString("style", previous.style) : previous.style;
        return new Profile(language, ids, json.optString("notes", previous.notes), style);
    }

    private static String recognizePhoto(Context context, Uri photo) throws Exception {
        InputImage image = InputImage.fromFilePath(context, photo);
        TextRecognizer recognizer =
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        try {
            return Tasks.await(recognizer.process(image), 15, TimeUnit.SECONDS).getText().trim();
        } finally {
            recognizer.close();
        }
    }

    private static String flightClarification(String language, boolean dictated) {
        return switch (Locale.forLanguageTag(language).getLanguage()) {
            case "pa" -> "ਫਲਾਈਟ ਨੰਬਰ ਸਾਫ਼ ਨਹੀਂ ਸੀ। ਸਿਰਫ਼ ਫਲਾਈਟ ਨੰਬਰ ਜਾਂ ਪੂਰਾ ਸੁਨੇਹਾ ਦੁਬਾਰਾ ਭੇਜੋ।";
            case "hi" ->
                    "फ़्लाइट नंबर स्पष्ट नहीं था। सिर्फ़ फ़्लाइट नंबर या पूरा संदेश फिर भेजें।";
            default ->
                    dictated
                            ? DICTATION_FLIGHT_CLARIFICATION
                            : "The flight number was unclear. Resend just the flight number or send"
                                    + " the whole message again.";
        };
    }

    private static boolean looksLikeFlight(String text) {
        return text.matches("(?isu).*(?:\\bflight\\b|boarding pass|फ़्लाइट|फ्लाइट|ਉਡਾਣ|ਫਲਾਈਟ).*");
    }

    private static JSONObject profileJson(Profile p) throws Exception {
        return new JSONObject()
                .put("language", p.language)
                .put("identifiers", new JSONObject(p.identifiers))
                .put("notes", p.notes)
                .put("style", p.style);
    }

    private static boolean remoteConfigured() {
        return !BuildConfig.LLM_URL.trim().isEmpty() && !BuildConfig.LLM_MODEL.trim().isEmpty();
    }

    private static void put(Map<String, String> fields, String name, String value) {
        if (!clean(value).isEmpty()) fields.put(name, value.trim());
    }

    private static String capture(String text, String expression) {
        Matcher matcher = Pattern.compile(expression).matcher(text);
        return matcher.find() ? matcher.group(1).trim() : "";
    }

    private static boolean sameIdentifier(String a, String b) {
        return !canonical(a).isEmpty() && canonical(a).equals(canonical(b));
    }

    private static String canonical(String value) {
        return clean(value).replaceAll("[\\s-]", "").toLowerCase(Locale.ROOT);
    }

    private static String clean(String text) {
        return text == null ? "" : text.trim();
    }

    private static String read(InputStream stream, int maxBytes) throws Exception {
        return new String(bytes(stream, maxBytes), StandardCharsets.UTF_8);
    }

    private static byte[] bytes(InputStream stream, int maxBytes) throws Exception {
        if (stream == null) throw new IllegalStateException("No input");
        try (InputStream input = stream;
                ByteArrayOutputStream data = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (data.size() + count > maxBytes)
                    throw new IllegalStateException("Input is too large");
                data.write(buffer, 0, count);
            }
            return data.toByteArray();
        }
    }
}
