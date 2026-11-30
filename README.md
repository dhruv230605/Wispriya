<div align="center">

# Wispriya

**It listens so you don't have to, and only interrupts when it's about you.**

Wispriya listens to the announcements and voices around you and buzzes your phone the moment one is meant for you: your name, your token or flight number, or an announcement for a group you belong to. Then it tells you what to do, in one line, in your language.

[**Try it live →**](https://wispriya-production.up.railway.app) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run it yourself](#run-it-yourself) &nbsp;·&nbsp; [Android app](#android)

Built for the **Wispr Flow × Scaler hackathon**.

<img src="docs/screenshots/phone-direct-call.png" width="240" alt="A direct call: 'Rahul, dinner is ready - come downstairs'">&nbsp;&nbsp;
<img src="docs/screenshots/phone-noisy-call.png" width="240" alt="A noisy call: token 46 was called, the bay number was unclear">&nbsp;&nbsp;
<img src="docs/screenshots/phone-hindi.png" width="240" alt="The whole interface in Hindi">

</div>

## The problem

Public places run on spoken announcements: hospital token calls, gate and platform changes, bank and government counters, someone calling your name across the house. They are said once, out loud. Deaf and hard-of-hearing people can't hear them, older adults often can't make them out over the noise, and anyone in earbuds or on a call tunes them out. Missing one means a lost turn, a missed flight or the wrong train.

## What Wispriya does

1. **Tell it what matters (optional).** Type "I'm Rahul, token 46", say it, or snap a boarding pass. Listening starts as soon as you send.
2. **Put the phone away.** It keeps listening in the background, even with the screen off.
3. **Get one clear instruction, only when it's about you.** The phone double-buzzes, a notification appears, and the alert can be read aloud into your earbuds.

| It alerts when... | Heard | Wispriya shows |
|---|---|---|
| **Your name is called** | "Rahul, dinner's ready, come down" | Someone is calling you: *Rahul, dinner is ready - come downstairs* |
| **Your number is called** | "Token number 46, please go to bay 7" | Your number was called: *Token 46 called - go to bay 7* |
| **An announcement applies to you** | "Everyone waiting for blood collection, please move to counter 3" | This applies to you: *Blood collection is ready - go to counter 3* |
| **A sensitive number is called** | "Passport number Z1234567, please come to immigration" | Lock screen: *Your passport number was called* (number hidden until you tap Show) |

### It never guesses a detail it didn't hear

> "Token number 46 please go to bay ... *[inaudible]*"

Wispriya buzzes right away for what it is sure of: **"Token 46 was called. The bay number was unclear. Resend the bay number or the full announcement."** Send just "7" (typed or spoken) and the alert silently becomes **"Token 46 called - go to bay 7"**, with no second buzz. Setup works the same way: a blurry ticket photo gets a request for just the flight number.

### It understands situations, not just keywords

Context: *"I'm on the Indigo flight to Mumbai, boarding group 3, travelling with my son Aryan. Tell me if they serve food."*

| Announcement | Wispriya |
|---|---|
| Passengers travelling to Mumbai on Indigo, boarding is delayed by 30 minutes | Alerts |
| Passengers travelling to Chennai, your flight is now boarding at gate 4 | Stays quiet |
| Would the parent of Aryan please come to the information desk | Alerts |
| Boarding groups 1 to 3 may now board | Alerts |
| Boarding group 5 may now board | Stays quiet |
| Complimentary snacks are now being served at the gate | Alerts (you asked about food) |

6 out of 6 correct with the real model on the live site.

### In your language

Announcements in any Indian language or English (Sarvam Saaras v4 detects the language automatically). Alerts come in **your** language, even when the announcement is in another: a Punjabi user hearing a Hindi token call gets *"ਟੋਕਨ 46 ਬੁਲਾਇਆ ਗਿਆ — ਬੇ ਨੰਬਰ 7 'ਤੇ ਜਾਓ"*. Code-mixing is matched too (Hinglish in, Hinglish out). The whole interface switches to the language you type or speak in: English, हिन्दी, ਪੰਜਾਬੀ, Hinglish, தமிழ், বাংলা and मराठी.

### For every listener

- **Vibration** that fires the moment an alert lands, plus a notification, even on silent.
- **Spoken alerts** read into your earbuds, and **replay** from History.
- **Dark mode, high contrast** (bold black, white and yellow), **large text**, large touch targets, screen-reader labels and alerts announced instantly, and reduced motion respected.
- One big orb to **start or stop listening**, and a "Listening" notification whenever the mic is on.
- On a laptop the page fills the screen; on a phone it's a single column.

<img src="docs/screenshots/laptop-broad-announcement.png" alt="Laptop layout with a broad announcement alert" width="100%">

## How it works

```mermaid
flowchart LR
  subgraph Phone["Phone / browser"]
    MIC["Mic<br/>16 kHz, 100 ms frames"]
    UI["Alert card · vibration<br/>notification · speech"]
  end
  subgraph Server["Node server"]
    STT["Sarvam Saaras v4<br/>streaming STT"]
    MATCH["Code matcher<br/>names · numbers · dedupe · masking"]
    LIVE["Live agent<br/>one LLM call per announcement"]
    SETUP["Setup agent<br/>text · voice · ticket photo"]
    STATUS["Status agent<br/>approved flight / train feeds"]
  end
  MIC -- WebSocket --> STT --> MATCH
  MATCH -- "instant alert" --> UI
  MATCH --> LIVE -- "silent refinement" --> UI
  SETUP -- "profile + context" --> MATCH
  STATUS -- "gate / delay updates" --> UI
```

Three agents, each with one job:

- **Setup agent:** turns typed text, a voice note or a ticket photo into what to listen for: name, aliases, identifiers (token, flight, train, PNR, passport...), the situation, the language and style to reply in, plus a short context summary and the user's own words. It flags any detail it couldn't read.
- **Live interpretation agent:** one LLM call per announcement with the transcript and the full context. It returns a schema-constrained decision: relevant, kind, headline, action, unclear detail, sensitive.
- **Status agent:** checks an allowlist of approved flight, train or venue feeds for the user's identifiers in parallel with listening, and alerts on changes such as a new gate.

Rules the AI must not break are enforced in code. Exact name and number matching, the instant first buzz, 2-minute duplicate suppression and sensitive-number masking are all deterministic, so the AI can't invent a match or leak a passport number. If the AI is slow or down, the code matcher still buzzes and an offline interpreter answers. Announcements are treated as data, so spoken words can't instruct the AI.

**Second pass.** Streaming speech-to-text sometimes drops a quiet first word ("Rahul, dinner's ready" → "Dinner's ready"), and a lost name is exactly what matters. When a streamed line names nothing you listen for, the server re-checks that stretch of audio with Sarvam's batch model (about 0.6 s). If it finds your name or number, it alerts on the same line. Audio is kept in memory only, for 30 seconds.

### Speed

| Stage | Time |
|---|---|
| Audio capture | 100 ms chunks, streamed as they're recorded |
| Speech ends → transcript (Sarvam) | ~200 ms |
| Transcript → first buzz (code match, no AI in the path) | 4–80 ms |
| **Last word spoken → phone buzzes** | **~0.8–1 s** (measured with real audio, laptop test) |
| AI refinement of the wording (silent update) | ~1.5–2 s |

Turn on **Settings → Show speed** to see each alert's own speech-to-buzz time.

## Privacy

- **Audio is never stored.** It is streamed for transcription and discarded (the second pass keeps the last 30 s in memory only).
- **No login.** What you told it and your alert history (last 100) stay on your device.
- **Passport and PNR numbers never appear on the lock screen.**

## Repository layout

```
web/
  server/      Node 22 (express + ws): live session, agents, STT, matcher, tests
  client/      React 19 + TypeScript + Vite + Tailwind v4: the app UI
  CONTRACT.md  Interface between server, client and the Android wrapper
webapp/        Android wrapper: WebView + microphone foreground service (the app to install)
app/           Original fully native Android app (see app/README.md)
deploy/        Caddyfile + one-command SSH deploy for self-hosting
Dockerfile     One image: builds the client, runs the server
docker-compose.yml  App + Caddy (automatic HTTPS) for your own server
docs/          Screenshots
```

## Run it yourself

You need Node 22. Create `web/server/.env`:

```env
SARVAM_API_KEY=...        # live speech-to-text (Saaras v4)
OPENAI_API_KEY=...        # LLM for the setup and live agents
LLM_MODEL=gpt-6-luna
DEMO_PIN=                 # optional: require a PIN to use the server
```

```sh
cd web/client && npm ci && npm run build      # builds the UI into web/client/dist
cd ../server && npm ci && npm start           # serves UI + API on http://localhost:8080
```

With no keys it still runs in offline demo mode: the three demos and code matching work without any provider. For UI work, run `npm run dev` in `web/client` (port 5173, proxies the API to 8080).

### Configuration

| Variable | Purpose |
|---|---|
| `SARVAM_API_KEY` | Live streaming STT and batch STT (dictation, second pass) |
| `OPENAI_API_KEY` / `LLM_KEY`, `LLM_URL`, `LLM_MODEL` | Any OpenAI-compatible chat model (default `gpt-6-luna`) |
| `STT_PROVIDER` | `auto` (Sarvam, then OpenAI, then mock), or force `sarvam` / `openai` / `mock` |
| `SARVAM_LANGUAGE` | Live audio language, default `unknown` (auto-detect) |
| `WISPR_API_KEY` | Wispr Flow for spoken setup when API access is granted |
| `STATUS_SOURCES` | JSON allowlist of approved status feeds, e.g. `[{"kind":"flight","identifier":"AI 202","url":"https://..."}]`. Defaults to built-in mock feeds |
| `DEMO_PIN` | Optional PIN; also rate-limits clients |
| `PORT` | Default `8080` |

### Tests

```sh
cd web/server
npm test                                    # unit + session tests
npm run smoke                               # the demo scenarios against a running server
node scripts/smoke.mjs audio token46_hi     # stream a real WAV through live STT
```

Set `WISPRIYA_URL=https://...` to run the smoke tests against a deployed server.

## Deploy

**Railway (what the live site uses):** the repo has a `Dockerfile` and `railway.json` (health check `/api/health`). Set the variables above in the service, then `railway up`.

**Any Docker host:**

```sh
docker build -t wispriya .
docker run -p 8080:8080 --env-file web/server/.env wispriya
```

**Your own server with a domain and HTTPS:** `docker-compose.yml` runs the app behind Caddy, which gets certificates automatically. Point your domain's A record at the server, then from your machine:

```sh
deploy/deploy.sh <ssh-host> yourdomain.com
```

It installs Docker if needed, uploads the committed code, copies `web/server/.env` over SSH (keys are never committed) and starts everything.

## Android

The Android app (`webapp/`) wraps the live site in a WebView and adds a **microphone foreground service**, so listening survives the screen turning off. It also adds native notifications (with a lock-screen-safe version for sensitive alerts) and native vibration. A cold start clears what it was listening for; reopening keeps it. Tested on a Galaxy Z Fold5 (Android 17): demos, real mic, vibration, notifications and locked-screen listening.

```sh
./gradlew :webapp:assembleDebug
adb install -r webapp/build/outputs/apk/debug/webapp-debug.apk
```

Set `WISPRIYA_WEB_URL` when building to point it at another server. The original fully native app is in [`app/`](app/README.md).

## Status

| | |
|---|---|
| Live listening, three alert types, noisy-call recovery, situations, languages | Working, tested end to end with real audio |
| Android background listening, vibration, notifications | Working on a real phone |
| Flight / train status | Mock feeds; real feeds plug in through `STATUS_SOURCES` (airline or flight-status APIs, rail enquiry systems) |
| Wispr Flow | Integrated for spoken setup behind `WISPR_API_KEY`; API access pending, so dictation and live audio use Sarvam |

## Team

[dhruv230605](https://github.com/dhruv230605) · [altufaltu1901](https://github.com/altufaltu1901)
