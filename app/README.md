# Wispriya native Android app

Wispriya is a native Android app for catching names, queue calls, travel changes and announcements that apply to you. It can keep listening while another app is open and show a notification when you need to act.

The original fully native version of Wispriya (Java, on-device listening). The main product is the web app plus the Android wrapper described in the [main README](../README.md). Run the commands below from the repository root.

## Run on Android

Use JDK 17, Android SDK 36 and an Android 9 or later device or emulator.

```sh
./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.wispriya.app/.MainActivity
```

Open **Try a demo** for three scenarios that work without provider credentials.

- **Direct call** shows Rahul that dinner is ready.
- **Broad announcement** directs someone waiting for blood collection to counter 3.
- **Missing bay** buzzes for token 46 and asks for the missing bay. Resend `7`, `Bay 7`, or the full announcement to update the original alert silently.

Use **Start listening** to open the microphone. Context is optional. Type a name, token or situation, or take a photo of a ticket. For spoken setup, tap **Dictate context**, speak, then finish and save the transcript. The app uses the profile’s language for alerts. Set the language in settings for typed context and photos.

## Connect live providers

Copy [providers.properties.example](../providers.properties.example) to `providers.properties` or set environment variables with the prefix `WISPRIYA_`, then rebuild. A local development credential supplied at build time is present in that APK. For a shared build, use authenticated service gateways and limited-scope session credentials.

| Setting | Contract |
| --- | --- |
| `SARVAM_API_KEY` | Enables [Sarvam Saaras v4 realtime speech-to-text](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/realtime-streaming) for live announcements and spoken setup. Without a key or gateway, Android speech recognition is used where available. |
| `SARVAM_LANGUAGE` | Live audio language, default `auto`. Set a code such as `hi-IN` or `en-IN` to match announcements at the venue. Dictation always detects the spoken language automatically. |
| `SARVAM_WS_URL` | Optional Sarvam-compatible gateway. The default connects directly to Sarvam. Use a gateway with server-held credentials for a distributed build. |
| `LLM_URL`, `LLM_KEY`, `LLM_MODEL` | Full OpenAI-compatible Chat Completions URL, optional bearer credential, and a model that accepts JSON output and image input. Offline behavior covers common identifiers and the built-in scenarios. Bundled Latin-script OCR can read standard flight codes on ticket images without a model credential. |
| `STATUS_SOURCES` | JSON allowlist for approved flight, train, or venue sources. Entry example `{"kind":"flight","identifier":"AI 202","url":"https://source.example/flights/ai202"}`. A matching HTTPS feed returns `{"identifier":"AI 202","message":"Flight AI 202 moved to gate 12.","action":"Go to gate 12."}`. The client sends the selected language as `Accept-Language`. |

The setup agent merges incoming context with what it already understood. The live agent receives that context and one usable transcript update in a single request. Exact identifier checks, alert deduplication and updates run in code. The status agent checks relevant allowlisted feeds in parallel with listening.

Incoming transcripts and profile data go to the configured model. Profile context and alert history are kept in memory. Android retains language and accessibility preferences, and uses a redacted version of passport alerts on the lock screen. Original audio is not stored. Replay shows the announcement text. Optional speech uses a connected headset and an installed Android voice.

## Latency verification

Sarvam provides speech-segment timestamps on finals. For an alert first triggered by a timestamped final, Wispriya reports the interval between the captured end of that segment and the Android vibration request. Early partials still alert immediately. Partial transcripts carry no timing, so those alerts omit the latency value. Physical motor response requires a device measurement.

A debug-only local WebSocket harness verifies that actual Android microphone PCM reaches the provider interface. The harness discards audio and supplies deterministic transcripts.

```sh
python3 tools/mock_speech_gateway.py
adb reverse tcp:8765 tcp:8765
WISPRIYA_SARVAM_WS_URL=ws://127.0.0.1:8765/speech ./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.wispriya.app/.MainActivity
adb logcat -s WispriyaLatency
```

Add `I'm Rahul. Token 46.` as context, then start listening. The harness logs PCM frame sizes and sends a direct call, a duplicate final, a different token, and a noisy call followed by a bay correction.
