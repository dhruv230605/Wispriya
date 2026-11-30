# Wispriya web — shared contract

Three parts are built in parallel against this file. Do not change a shape here without saying so in your report.

- `web/server/` — Node 22, plain JavaScript ESM (`"type":"module"`), deps: `express`, `ws`, `dotenv`. No TypeScript, no build step.
- `web/client/` — Vite + React 19 + TypeScript + Tailwind v4 (`@tailwindcss/vite`). Builds to `web/client/dist`, which the server serves statically.
- `webapp/` — Android Gradle module (Java) in the existing root Gradle project: a WebView wrapper around the deployed site with a microphone foreground service.

Ports: server listens on `PORT` (default 8080). In dev the client runs on Vite (5173) and proxies `/api` and `/ws` to 8080.

## Server environment (`web/server/.env`, gitignored; `.env.example` committed)

| Var | Default | Meaning |
|---|---|---|
| `PORT` | 8080 | |
| `OPENAI_API_KEY` | — | Used by OpenAI STT and as default LLM key |
| `LLM_URL` | `https://api.openai.com/v1/chat/completions` | Any OpenAI-compatible chat completions URL |
| `LLM_KEY` | `OPENAI_API_KEY` | |
| `LLM_MODEL` | `gpt-6-luna` | Must accept JSON output + image input |
| `STT_PROVIDER` | `auto` | `auto` = sarvam if `SARVAM_API_KEY`, else openai if `OPENAI_API_KEY`, else `mock` |
| `OPENAI_STT_MODEL` | `gpt-live-transcribe` | |
| `OPENAI_BATCH_STT_MODEL` | `gpt-transcribe` | For spoken setup (batch) |
| `SARVAM_API_KEY` | — | |
| `SARVAM_LANGUAGE` | `unknown` | Sarvam `language-code` (auto-detect) |
| `WISPR_API_KEY` | — | Optional; if set, spoken setup uses Wispr Flow |
| `DEMO_PIN` | — | If set, `/ws` and `/api/*` (except health) require `pin` (query `?pin=` or header `x-wispriya-pin`) |
| `STATUS_SOURCES` | built-in mock list | JSON array `[{kind,identifier,url}]` |

No LLM key → server uses an offline heuristic interpreter (good enough for the three demo scenarios). No STT key → `mock` STT (audio discarded; only `inject` produces transcripts).

## Data shapes

```ts
type Identifier = {
  kind: "name" | "token" | "flight" | "train" | "pnr" | "passport" | "seat" | "gate" | "platform" | "counter" | "other";
  value: string;        // normalised, e.g. "AI 202", "46", "Rahul"
  label: string;        // human label in English, e.g. "Flight", "Token"
  sensitive: boolean;   // passport, aadhaar, phone, PNR -> true
};

type Unclear = { field: string; message: string };   // message is shown verbatim, in the user's language

type Profile = {
  name: string | null;
  aliases: string[];            // nicknames, "beta", etc.
  identifiers: Identifier[];    // never includes the name itself
  situation: string;            // one line: "At Delhi airport for flight AI 202; waiting for blood collection"
  language: string;             // BCP-47-ish short code of the language the user SPOKE/chose: "en","hi","pa","ta",...
  languageStyle: string;        // e.g. "Hinglish, Latin script" — how to write alerts
  unclear: Unclear[];           // details the setup agent could not read
};

type Alert = {
  id: string;
  kind: "direct" | "identifier" | "broad" | "status";
  headline: string;        // ONE line, in profile language: why it matters + what to do. e.g. "Token 46 called — go to bay 7"
  action: string;          // short imperative, profile language: "Go to bay 7"
  matchedText: string;     // the relevant words from the announcement, original language
  transcript: string;      // full announcement text the decision used
  unclear: Unclear | null; // e.g. {field:"bay number", message:"Token 46 was called. The bay number was unclear. Resend the bay number or the full announcement."}
  sensitive: boolean;
  lockScreenText: string;  // safe for lock screen: masked if sensitive ("Your passport number was called")
  identifier: string | null; // the matched identifier value / name, null for broad
  stage: "fast" | "llm" | "clarified" | "status";
  spokenAt: number | null; // epoch ms on the CLIENT clock when the relevant words were last heard (from audio frame timestamps); null if unknown
  createdAt: number;       // server epoch ms
  language: string;
};
```

## WebSocket `/ws` (`?pin=` when DEMO_PIN set)

Client → server, JSON text frames:
- `{"type":"start","profile":Profile,"language":"en"}` — begin a listening session. Server opens STT.
- `{"type":"profile","profile":Profile}` — replace context mid-session.
- `{"type":"stop"}` — close STT, keep socket.
- `{"type":"inject","text":"Rahul, dinner's ready","final":true}` — treat text as a transcript update (demo + tests). `spokenAt` = server receive time converted to the client clock is not possible, so use `Date.now()` of the server; clients may pass `"spokenAt": <epoch ms>` to override.
- `{"type":"clarify","alertId":"a1","text":"7"}` — user resends a missing detail or the full announcement. Server answers with `alert_update` (never a new buzz).

Client → server, binary frames (audio): bytes 0–7 = Float64 little-endian epoch ms (client clock) of the frame's first sample; rest = PCM16 little-endian mono 16 kHz. ~100 ms per frame (1600 samples). Server resamples for providers that need another rate (OpenAI wants 24 kHz).

Server → client:
- `{"type":"ready","stt":"openai|sarvam|mock","llm":"<model or offline>"}`
- `{"type":"transcript","segmentId":"s3","text":"...","final":false}` — partials replace the same `segmentId`'s text.
- `{"type":"alert","alert":Alert}` — NEW alert: client buzzes immediately.
- `{"type":"alert_update","alert":Alert}` — same `id`, silent update in place (better wording from LLM, clarification answer, correction).
- `{"type":"status","alert":Alert}` — from the status agent; kind `"status"`; buzz once per distinct message.
- `{"type":"error","message":"..."}`

## REST

- `GET /api/health` → `{ok:true, stt, llm, pinRequired:boolean}`
- `POST /api/setup` JSON `{text?, imageBase64?, imageMime?, audioBase64?, audioMime?, language?, profile?: Profile}` → `{profile: Profile, transcript?: string, unclear: Unclear[]}`. Merges into the given profile: keeps details already understood. `audioBase64` (webm/opus or wav) is transcribed (Wispr if key, else Sarvam REST, else OpenAI batch) and its detected language becomes `profile.language` unless `language` is given. If a detail in dictation is unclear the message names the source, e.g. "The flight number from Wispr Flow was unclear. Resend just the flight number or send the whole message again."
- `GET /api/mock-status/:kind/:identifier` → `{identifier, message, action}` canned status (e.g. flight AI 202 gate change to 12). Mock "approved source".

## Live path rules (server)

1. Every transcript update (partial or final) first runs the **code matcher**: normalised exact match of profile name/aliases and identifier values (case/space/hyphen-insensitive; spelled numbers "forty six"→46, "two zero two"→202). A hit sends a `stage:"fast"` alert immediately with a templated headline ("Token 46 was called", "Someone called Rahul") in profile language (templates for en, hi, pa at least; fallback en).
2. In parallel, the **live interpretation agent** (exactly ONE LLM call per decision) gets the transcript so far for the segment + profile and returns JSON `{relevant, kind, headline, action, matchedText, unclear:{field,message}|null, sensitive, identifier}`. Call it when a final arrives, or when a partial contains a candidate cue (matcher hit, or words like passengers/please/counter/gate/platform/token/everyone/attention/कृपया/यात्री) and has grown since the last call. At most one in-flight call per segment; when it returns, re-call if the text grew. No timers, no batching.
3. LLM result with `relevant:true` → if a fast alert for the same identifier/segment exists, `alert_update` it (silent); else new `alert`. `relevant:false` after a fast alert → leave the fast alert.
4. **Duplicate suppression in code**: key = `kind|identifier|normalised action`; same key within 120 s → suppress (a final repeating a partial must not buzz twice).
5. Sensitive identifiers: `lockScreenText` never contains the value.
6. `spokenAt`: timestamp (client clock) of the end of the last audio frame whose RMS is above a speech threshold, at the moment the transcript update arrived. For `inject`, the provided `spokenAt` or null.
7. **Status agent**: on `start`, for every flight/train identifier with a matching `STATUS_SOURCES` entry, fetch sources in parallel (and re-poll every 30 s) and push `status` alerts as each arrives.
8. **Clarify**: one LLM call with original alert + user's text → `alert_update` with `stage:"clarified"`, `unclear:null` if resolved. Keep what was already understood. If still unclear, keep `unclear` with an updated message.

## Android bridge (WebView wrapper ↔ web client)

The wrapper injects `window.WispriyaAndroid` (JavascriptInterface). The client must feature-detect it:
- `WispriyaAndroid.startListening()` / `stopListening()` — start/stop the microphone foreground service (keeps the process and WebView alive in background).
- `WispriyaAndroid.alert(json: string)` — native notification + vibration for a new Alert (uses `lockScreenText` as the public/lock-screen version). Called for `alert` and `status`, NOT for `alert_update`.
- `WispriyaAndroid.update(json: string)` — silently update the notification for an existing alert id.
When the bridge exists the client should not also fire web Notifications.

## Client test hooks

Stable `data-testid`s: `listen-toggle`, `context-text`, `context-save`, `context-photo`, `context-dictate`, `profile-chips`, `transcript-feed`, `alert-card`, `alert-headline`, `alert-unclear`, `clarify-input`, `clarify-send`, `latency`, `history-list`, `settings-language`, `demo-direct`, `demo-broad`, `demo-noisy`, `pin-input`.
