package com.wispriya.app;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Small offline interpreter shared by the demo and the live fallback. */
final class LocalAnnouncements {
    private static final String BLOOD =
            "(?iu)blood\\s+(?:sample\\s+)?(?:collection|draw|test)|sample collection|phlebotomy|खून"
                + " का नमूना|रक्त संग्रह|रक्त का नमूना|ਖੂਨ ਦਾ ਨਮੂਨਾ|ਲਹੂ ਦਾ ਨਮੂਨਾ";
    private static final String NUMBER = "[\\p{Nd}]{1,5}[a-z]?";
    private static final Pattern PLACE =
            Pattern.compile(
                    "(?iu)(?<![\\p{L}\\p{N}])(bay|gate|platform|counter|desk|room|window|काउंटर|काउण्टर|"
                        + "प्लेटफॉर्म|गेट|बे|ਕਾਊਂਟਰ|ਪਲੇਟਫਾਰਮ|ਗੇਟ|ਬੇ)"
                        + "(?:\\s+(?:number|no\\.?|ਨੰਬਰ|नंबर))?\\s*[:#-]?\\s*("
                            + NUMBER
                            + ")(?![\\p{L}\\p{N}])");
    private static final Pattern UNKNOWN_PLACE =
            Pattern.compile(
                    "(?iu)(?<![\\p{L}\\p{N}])(bay|gate|platform|counter|desk|room|window|काउंटर|प्लेटफॉर्म|गेट|"
                        + "बे|ਕਾਊਂਟਰ|ਪਲੇਟਫਾਰਮ|ਗੇਟ|ਬੇ)(?=\\s*(?:number\\s*)?[\\[?.…]|\\s*$)");
    private static final Pattern DIRECT_ACTION =
            Pattern.compile("(?iu)(?:dinner(?:[’']s| is)?\\s+ready|खाना तैयार है|ਖਾਣਾ ਤਿਆਰ ਹੈ)");
    private static final Pattern DELAY =
            Pattern.compile(
                    "(?iu)(?:delay(?:ed)?(?:\\s+(?:by|for))?\\s*[\\p{Nd}]+\\s*(?:minutes?|hours?|mins?)|cancelled|canceled|delayed|now"
                        + " boarding|last call|final call)");

    private LocalAnnouncements() {}

    static Agents.Decision interpret(Agents.Profile profile, String text, String unresolved) {
        Agents.Decision correction = correction(profile, text, unresolved);
        if (correction != null) return correction;
        Match match = match(profile, text);
        Place place = place(text);
        Matcher unknown = UNKNOWN_PLACE.matcher(text);
        if (match != null) {
            if (place != null) return locationDecision(profile, match, text, place, null);
            if (unknown.find()) {
                return locationDecision(profile, match, text, null, placeKind(unknown.group(1)));
            }
            return directDecision(profile, match, text);
        }

        String audience = profile.notes + " " + profile.identifiers.getOrDefault("request", "");
        Pattern blood = Pattern.compile(BLOOD);
        if (blood.matcher(audience).find() && blood.matcher(text).find() && place != null) {
            String action = destination(profile, place);
            String message =
                    switch (language(profile)) {
                        case "pa" -> "ਖੂਨ ਦਾ ਨਮੂਨਾ ਦੇਣ ਲਈ " + action;
                        case "hi" -> "खून का नमूना देने के लिए " + action;
                        default -> "Blood collection. " + action;
                    };
            return new Agents.Decision(true, false, "blood_collection", text, action, "", message);
        }
        return new Agents.Decision(false, false, "", "", "", "", "");
    }

    static Agents.Decision correction(Agents.Profile profile, String text, String prior) {
        if (prior == null || prior.trim().isEmpty()) return null;
        Match match = match(profile, prior);
        Matcher missing = UNKNOWN_PLACE.matcher(prior);
        if (match == null || !missing.find()) return null;
        String kind = placeKind(missing.group(1));
        Place heard = place(text);
        if (heard == null && text.trim().matches("(?iu)^" + NUMBER + "[.!]?$")) {
            heard = new Place(kind, digits(text.trim().replaceFirst("[.!]$", "")));
        }
        if (heard == null || !heard.kind.equals(kind)) return null;
        Match recent = match(profile, text);
        if (recent != null && !recent.kind.equals(match.kind)) return null;
        if (hasUnmatchedAddressedId(text, profile.identifiers)) return null;
        return locationDecision(profile, match, text, heard, null);
    }

    static String matchKind(Agents.Profile profile, String text) {
        Match match = match(profile, text);
        return match == null ? "" : match.kind;
    }

    static String passportSummary(Agents.Profile profile) {
        return reason(profile, new Match("passport", ""));
    }

    static boolean hasUnmatchedAddressedId(String text, Map<String, String> ids) {
        return isUnmatched(
                        text,
                        ids,
                        "token",
                        "(?:token|टोकन|ਟੋਕਨ)(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*([\\p{Nd}]{1,9})")
                || isUnmatched(
                        text,
                        ids,
                        "flight",
                        "(?:flight|उड़ान|ਫਲਾਈਟ)\\s+(?:number\\s+)?([A-Z0-9]{2}[-"
                            + " ]?[\\p{Nd}]{2,4}[A-Z]?)")
                || isUnmatched(
                        text,
                        ids,
                        "train",
                        "(?:train|ट्रेन|ਰੇਲ)\\s+(?:number\\s+)?([\\p{Nd}]{3,6})")
                || isUnmatched(
                        text,
                        ids,
                        "passport",
                        "(?:passport|पासपोर्ट|ਪਾਸਪੋਰਟ)(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*([A-Z0-9]{5,12})");
    }

    private static boolean isUnmatched(
            String text, Map<String, String> ids, String kind, String pattern) {
        Matcher matcher =
                Pattern.compile("(?iu)(?<![\\p{L}\\p{N}])" + pattern + "(?![\\p{L}\\p{N}])")
                        .matcher(digits(text));
        boolean sawIdentifier = false;
        while (matcher.find()) {
            String candidate = matcher.group(1);
            if (kind.equals("passport") && !candidate.matches("(?s).*\\d.*")) continue;
            sawIdentifier = true;
            if (canonical(candidate).equals(canonical(ids.getOrDefault(kind, "")))) return false;
        }
        return sawIdentifier;
    }

    private static Match match(Agents.Profile profile, String text) {
        String available = digits(text);
        for (String kind :
                new String[] {
                    "passport", "flight", "train", "token", "name", "venue", "call", "home"
                }) {
            String wanted = profile.identifiers.getOrDefault(kind, "").trim();
            if (wanted.isEmpty()) continue;
            String target = digits(wanted);
            if (kind.equals("flight") || kind.equals("passport")) {
                target = target.replaceAll("[^\\p{L}\\p{N}]", "");
                StringBuilder spaced = new StringBuilder();
                for (int i = 0; i < target.length(); i++) {
                    if (i > 0
                            && Character.isDigit(target.charAt(i))
                                    != Character.isDigit(target.charAt(i - 1))) {
                        spaced.append("[\\s-]*");
                    }
                    spaced.append(Pattern.quote(String.valueOf(target.charAt(i))));
                }
                target = spaced.toString();
            } else {
                target = Pattern.quote(target);
            }
            if (findWhole(available, target)) {
                if (kind.equals("token") && !hasQueueFraming(available, wanted)) continue;
                return new Match(kind, wanted);
            }
        }
        return null;
    }

    private static boolean hasQueueFraming(String text, String token) {
        String number = Pattern.quote(digits(token));
        return findWhole(
                        text,
                        "(?:token|टोकन|ਟੋਕਨ|number|नंबर|ਨੰਬਰ)"
                                + "(?:\\s+(?:number|no\\.?|नंबर|ਨੰਬਰ))?\\s*[:#-]?\\s*"
                                + number)
                || text.trim()
                        .matches("(?iu)^#?" + number + "(?:[,.!?].*|\\s+(?:please|आइए|ਆਓ).*)?$");
    }

    private static boolean findWhole(String text, String expression) {
        return !expression.isEmpty()
                && Pattern.compile(
                                "(?iu)(?<![\\p{L}\\p{M}\\p{N}])"
                                        + expression
                                        + "(?![\\p{L}\\p{M}\\p{N}])")
                        .matcher(text)
                        .find();
    }

    private static Agents.Decision directDecision(Agents.Profile p, Match match, String text) {
        Matcher dinner = DIRECT_ACTION.matcher(text);
        String action = "";
        if (dinner.find()) {
            action =
                    switch (language(p)) {
                        case "pa" -> "ਖਾਣਾ ਤਿਆਰ ਹੈ।";
                        case "hi" -> "खाना तैयार है।";
                        default -> "Dinner is ready.";
                    };
        } else {
            Matcher delay = DELAY.matcher(text);
            if (delay.find()) action = delay.group();
            else if (match.kind.equals("name") && !text.equalsIgnoreCase(match.value)) {
                String tail =
                        text.replaceFirst("(?iu)^" + Pattern.quote(match.value) + "[\\s,;:]+", "");
                if (!tail.equals(text)) action = tail;
            }
        }
        String reason = reason(p, match);
        String message = action.isEmpty() ? reason : reason + " " + action;
        return new Agents.Decision(
                true, match.kind.equals("passport"), match.kind, text, action, "", message);
    }

    private static Agents.Decision locationDecision(
            Agents.Profile p, Match match, String evidence, Place place, String unknown) {
        String action = place == null ? "" : destination(p, place);
        String unclear = "";
        String detail;
        if (place != null) {
            detail = action;
        } else {
            String label = translatedPlace(p, unknown);
            String lang = language(p);
            unclear =
                    switch (lang) {
                        case "pa" -> label + " ਨੰਬਰ";
                        case "hi" -> label + " नंबर";
                        default -> label + " number";
                    };
            detail =
                    switch (lang) {
                        case "pa" ->
                                unclear
                                        + " ਸਾਫ਼ ਨਹੀਂ ਸੀ। "
                                        + unclear
                                        + " ਜਾਂ ਪੂਰਾ ਐਲਾਨ ਦੁਬਾਰਾ ਭੇਜੋ।";
                        case "hi" ->
                                unclear
                                        + " स्पष्ट नहीं था। "
                                        + unclear
                                        + " या पूरी घोषणा फिर भेजें।";
                        default ->
                                "The "
                                        + unclear
                                        + " was unclear. Resend the "
                                        + unclear
                                        + " or the full announcement.";
                    };
        }
        return new Agents.Decision(
                true,
                match.kind.equals("passport"),
                match.kind,
                evidence,
                action,
                unclear,
                reason(p, match) + " " + detail);
    }

    private static String reason(Agents.Profile p, Match match) {
        return switch (language(p)) {
            case "pa" ->
                    switch (match.kind) {
                        case "passport" -> "ਤੁਹਾਡਾ ਪਾਸਪੋਰਟ ਨੰਬਰ ਬੁਲਾਇਆ ਗਿਆ।";
                        case "token" -> "ਟੋਕਨ " + match.value + " ਬੁਲਾਇਆ ਗਿਆ।";
                        case "flight" -> "ਫਲਾਈਟ " + match.value + " ਲਈ ਐਲਾਨ।";
                        case "train" -> "ਰੇਲ " + match.value + " ਲਈ ਐਲਾਨ।";
                        default -> match.value + " ਨੂੰ ਬੁਲਾਇਆ ਗਿਆ।";
                    };
            case "hi" ->
                    switch (match.kind) {
                        case "passport" -> "आपका पासपोर्ट नंबर पुकारा गया।";
                        case "token" -> "टोकन " + match.value + " पुकारा गया।";
                        case "flight" -> "उड़ान " + match.value + " के लिए घोषणा।";
                        case "train" -> "ट्रेन " + match.value + " के लिए घोषणा।";
                        default -> match.value + " को पुकारा गया।";
                    };
            default ->
                    switch (match.kind) {
                        case "passport" -> "Your passport number was called.";
                        case "token" -> "Token " + match.value + " was called.";
                        case "flight" -> "Flight " + match.value + " was announced.";
                        case "train" -> "Train " + match.value + " was announced.";
                        default -> match.value + " was called.";
                    };
        };
    }

    private static String destination(Agents.Profile p, Place place) {
        String label = translatedPlace(p, place.kind);
        return switch (language(p)) {
            case "pa" -> label + " " + place.value + " ਤੇ ਜਾਓ।";
            case "hi" -> label + " " + place.value + " पर जाएँ।";
            default -> "Go to " + label + " " + place.value + ".";
        };
    }

    private static String translatedPlace(Agents.Profile p, String kind) {
        switch (language(p)) {
            case "pa":
                return switch (kind) {
                    case "bay" -> "ਬੇ";
                    case "gate" -> "ਗੇਟ";
                    case "platform" -> "ਪਲੇਟਫਾਰਮ";
                    case "counter" -> "ਕਾਊਂਟਰ";
                    case "room" -> "ਕਮਰਾ";
                    default -> kind;
                };
            case "hi":
                return switch (kind) {
                    case "bay" -> "बे";
                    case "gate" -> "गेट";
                    case "platform" -> "प्लेटफॉर्म";
                    case "counter" -> "काउंटर";
                    case "room" -> "कमरा";
                    default -> kind;
                };
            default:
                return kind;
        }
    }

    private static String language(Agents.Profile profile) {
        return Locale.forLanguageTag(profile.language).getLanguage();
    }

    private static Place place(String text) {
        Matcher place = PLACE.matcher(text);
        return place.find() ? new Place(placeKind(place.group(1)), digits(place.group(2))) : null;
    }

    private static String placeKind(String word) {
        return switch (word.toLowerCase(Locale.ROOT)) {
            case "काउंटर", "काउण्टर", "ਕਾਊਂਟਰ" -> "counter";
            case "प्लेटफॉर्म", "ਪਲੇਟਫਾਰਮ" -> "platform";
            case "गेट", "ਗੇਟ" -> "gate";
            case "बे", "ਬੇ" -> "bay";
            default -> word.toLowerCase(Locale.ROOT);
        };
    }

    private static String canonical(String value) {
        return digits(value).toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]", "");
    }

    private static String digits(String value) {
        String normalized = Normalizer.normalize(value, Normalizer.Form.NFKC);
        StringBuilder result = new StringBuilder();
        normalized
                .codePoints()
                .forEach(
                        codePoint -> {
                            int digit = Character.digit(codePoint, 10);
                            if (digit >= 0) result.append(digit);
                            else result.appendCodePoint(codePoint);
                        });
        return result.toString();
    }

    private static final class Match {
        final String kind;
        final String value;

        Match(String kind, String value) {
            this.kind = kind;
            this.value = value;
        }
    }

    private static final class Place {
        final String kind;
        final String value;

        Place(String kind, String value) {
            this.kind = kind;
            this.value = value;
        }
    }
}
