# Local Sarvam transport smoke test

The Python fixture implements Sarvam's realtime WebSocket message shape and discards incoming PCM. In separate terminals, run:

```sh
python3 tools/mock_speech_gateway.py --dictation-first
```

```sh
adb reverse tcp:8765 tcp:8765
WISPRIYA_SARVAM_WS_URL=ws://127.0.0.1:8765/speech ./gradlew :app:installDebug
```

Tap **Dictate context**, then finish and save the returned name and token. The next connection uses the ambient alert fixture. Omit `--dictation-first` to test ambient listening after adding the context manually. Check `adb logcat -s WispriyaLatency` for the timed final alert.
