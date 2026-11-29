#!/usr/bin/env python3
"""Local, dependency-free WebSocket mock for SpeechStream's debug PCM smoke test.

Listen only on loopback. Audio frames are counted and discarded immediately; no
recording or external connection is made. Android emulator use: adb reverse tcp:8765 tcp:8765.
"""

import argparse
import base64
import hashlib
import json
import socket
import struct
import time

HOST = "127.0.0.1"
PORT = 8765
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


def read_exact(stream, size):
    chunks = bytearray()
    while len(chunks) < size:
        chunk = stream.read(size - len(chunks))
        if not chunk:
            raise EOFError
        chunks.extend(chunk)
    return bytes(chunks)


def send_frame(sock, opcode, payload=b""):
    size = len(payload)
    head = bytes([0x80 | opcode])
    if size < 126:
        head += bytes([size])
    elif size < 65536:
        head += bytes([126]) + struct.pack("!H", size)
    else:
        head += bytes([127]) + struct.pack("!Q", size)
    sock.sendall(head + payload)


def send_event(client, **event):
    send_frame(client, 1, json.dumps(event).encode("utf-8"))


def result(client, transcript, is_final, end_s=None, language="en-IN"):
    event = {"event": "transcript.final" if is_final else "transcript.partial",
             "text": transcript, "language": language}
    if end_s is not None:
        event["end_s"] = end_s
    send_event(client, **event)
    print(f"sent {event['event']}: {transcript}", flush=True)


def handle(client, address, dictation):
    stream = client.makefile("rb")
    request = stream.readline().decode("ascii", "replace").strip()
    headers = {}
    while True:
        line = stream.readline()
        if not line or line in (b"\r\n", b"\n"):
            break
        key, _, value = line.decode("ascii", "replace").partition(":")
        headers[key.lower().strip()] = value.strip()
    key = headers.get("sec-websocket-key")
    if not key or "upgrade" not in headers.get("connection", "").lower():
        client.sendall(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n")
        return
    accept = base64.b64encode(hashlib.sha1((key + GUID).encode("ascii")).digest()).decode("ascii")
    client.sendall(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                    f"Sec-WebSocket-Accept: {accept}\r\n\r\n").encode("ascii"))
    print(f"connected {address[0]} request={request}", flush=True)
    send_event(client, event="session.begin", session_id="local-test", config={})
    started = time.monotonic()
    total = 0
    frames = 0
    try:
        while True:
            first, second = read_exact(stream, 2)
            opcode = first & 0x0F
            masked = (second & 0x80) != 0
            size = second & 0x7F
            if size == 126:
                size = struct.unpack("!H", read_exact(stream, 2))[0]
            elif size == 127:
                size = struct.unpack("!Q", read_exact(stream, 8))[0]
            mask = read_exact(stream, 4) if masked else b""
            # Read one websocket message at a time; PCM is intentionally discarded.
            payload = read_exact(stream, size)
            if masked:
                payload = bytes(value ^ mask[i & 3] for i, value in enumerate(payload))
            if opcode == 8:
                break
            if opcode == 9:
                send_frame(client, 10, payload)
                continue
            if opcode != 1:
                continue
            message = json.loads(payload)
            if message["event"] == "end":
                print("received end", flush=True)
                if dictation:
                    result(client, "My name is Rahul. Token 46.", True, total / 32000, "pa-IN")
                send_event(client, event="session.end", audio_duration_s=total / 32000)
                send_frame(client, 8, struct.pack("!H", 1000))
                break
            if message["event"] != "audio_input":
                continue
            samples = base64.b64decode(message["audio"], validate=True)
            size = len(samples)
            assert 0 < size <= 640 and size % 2 == 0, f"Unexpected PCM byte count: {size}"
            now = time.monotonic()
            if frames == 0:
                started = now
            frames += 1
            total += size
            if frames <= 5 or frames % 20 == 0:
                duration = total / 32000
                elapsed = now - started
                print(f"pcm frame={frames} bytes={size} total_bytes={total} audio_s={duration:.3f} wall_s={elapsed:.3f}", flush=True)
            if dictation:
                if frames == 20:
                    result(client, "My name is Rahul", False, language="pa-IN")
                continue
            if frames == 20:
                result(client, "Rahul, dinner is ready", False)
            if frames == 40:
                result(client, "Rahul, dinner is ready", True, 0.34)
            if frames == 75:
                result(client, "Token 146, go to bay 4", True, 1.47)
            if frames == 110:
                result(client, "Token 46, please go to bay [inaudible]", True, 2.10)
            if frames == 220:
                result(client, "Bay 7", True, 4.30)
    except (EOFError, ConnectionError, BrokenPipeError):
        pass
    finally:
        print(f"closed frames={frames} bytes={total} audio_s={total / 32000.0:.3f}", flush=True)
        try:
            stream.close()
            client.close()
        except OSError:
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dictation-first", action="store_true",
                        help="Use the first WebSocket connection for the speech setup test.")
    args = parser.parse_args()
    dictation = args.dictation_first
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server:
        server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        server.bind((HOST, PORT))
        server.listen(1)
        print(f"local PCM mock listening on ws://{HOST}:{PORT}/speech (loopback only)", flush=True)
        while True:
            client, address = server.accept()
            with client:
                handle(client, address, dictation)
            dictation = False


if __name__ == "__main__":
    main()
