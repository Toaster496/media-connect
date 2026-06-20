# Discord Rich Presence Bridge

> **Status: Scaffolded for v1.1** — The bridge code exists in `src/lib/discord-bridge.js` but is not invoked by the background script in v1.0.

MediaConnect includes a Chrome Native Messaging bridge for optional Discord Rich Presence integration. This allows what you're listening to be displayed on your Discord profile.

## Overview

```
┌──────────────────┐     Native Messaging      ┌──────────────────┐
│  MediaConnect    │ ◄═══════════════════════► │  Bridge Host     │
│  (Chrome Ext)    │   (stdin/stdout pipe)     │  (Local App)     │
│                  │                            │                  │
│ discord-bridge.js │   JSON over length-prefixed│ com.mediaconnect │
│                  │   binary framing           │   .bridge        │
└──────────────────┘                            └────────┬─────────┘
                                                         │
                                                         │ Discord IPC
                                                         ▼
                                                ┌──────────────────┐
                                                │  Discord Client  │
                                                │  (Rich Presence) │
                                                └──────────────────┘
```

## Requirements

- Chrome extension with `nativeMessaging` permission
- A local companion application registered as `com.mediaconnect.bridge`
- Discord desktop client running

## Protocol Specification v1.0.0

### Wire Format

Messages are JSON objects prefixed with a 32-bit little-endian length header.

```
[4 bytes: message length (LE uint32)][N bytes: UTF-8 JSON]
```

### Message Types

#### Handshake (Extension → Host)

Sent immediately after connecting to the native port.

```json
{
  "type": "handshake",
  "version": "1.0.0",
  "protocol": "mediaconnect"
}
```

#### Handshake Acknowledgment (Host → Extension)

Response to successful handshake.

```json
{
  "type": "handshake_ack",
  "version": "1.0.0"
}
```

#### Set Activity (Extension → Host)

Updates Discord Rich Presence.

```json
{
  "type": "setActivity",
  "details": "Song Title",
  "state": "Artist Name",
  "startTimestamp": 1700000000,
  "endTimestamp": 1700000360,
  "largeImageKey": "https://i.imgur.com/artwork.jpg"
}
```

| Field | Type | Max Length | Description |
|-------|------|------------|-------------|
| `details` | `string` | 128 chars | Track title |
| `state` | `string` | 128 chars | Artist name |
| `startTimestamp` | `number` | — | Unix timestamp when playback started |
| `endTimestamp` | `number` | — | Unix timestamp when playback ends |
| `largeImageKey` | `string` | 256 chars | Artwork URL |

#### Clear Activity (Extension → Host)

Removes Rich Presence.

```json
{
  "type": "clearActivity"
}
```

#### Ping (Both Directions)

Keepalive message.

```json
{
  "type": "ping"
}
```

#### Pong (Both Directions)

Keepalive response.

```json
{
  "type": "pong"
}
```

### String Limits

All strings are automatically truncated to protocol limits:

| Field | Limit |
|-------|-------|
| `details` | 128 characters |
| `state` | 128 characters |
| `largeImageKey` | 256 characters |

### Timestamps

- `startTimestamp`: Set to `Date.now() / 1000` when playback starts
- `endTimestamp`: Set to `startTimestamp + duration` when playback starts
- Both are Unix epoch seconds (not milliseconds)

## Behavior

### Connection

1. Extension calls `chrome.runtime.connectNative('com.mediaconnect.bridge')`
2. Native messaging pipe opens (stdin/stdout)
3. Extension sends `handshake` message
4. Host responds with `handshake_ack`
5. Bridge is ready to send activity updates

### Auto-Reconnect

On unexpected disconnect (host crashes, pipe error):

1. Bridge fires `onDisconnect` handler
2. Wait 5 seconds
3. Attempt `chrome.runtime.connectNative()` again
4. Repeat until successful

### Message Queuing

Messages sent before handshake completes are queued:

```
connect() → queue: [setActivity]
         → handshake sent
         → handshake_ack received
         → flush queue: [setActivity sent]
```

### Timeout

Request-response pairs have a 5-second timeout:

- `handshake` → wait for `handshake_ack`
- `setActivity` → wait for acknowledgment
- `ping` → wait for `pong`

## Native Host Manifest

The companion application must register a native messaging host manifest:

```json
{
  "name": "com.mediaconnect.bridge",
  "description": "MediaConnect Discord Rich Presence Bridge",
  "path": "/path/to/bridge-host",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://YOUR_EXTENSION_ID/"
  }
}
```

### Installation Locations

| OS | Path |
|---|---|
| Windows | `%LOCALAPPDATA%\Google\Chrome\UserData\Default\External Extensions\` |
| macOS | `~/Library/Application Support/Google/Chrome/External Extensions/` |
| Linux | `~/.config/google-chrome/External Extensions/` |

## Implementation

### File: `src/lib/discord-bridge.js`

```javascript
// Key functions:
connect()       // Establish native port, send handshake
disconnect()    // Close port, clear state
isConnected()   // Check connection status
setActivity()   // Send setActivity with truncation
clearActivity() // Send clearActivity
```

### Integration Points

The background service worker (`src/background/background.js`) contains a placeholder for Discord integration:

```javascript
// In background.js (v1.1 placeholder):
// chrome.alarms.onAlarm.addListener((alarm) => {
//   if (alarm.name === 'discordUpdate') {
//     // Send current activeMedia to Discord bridge
//   }
// });
```

## Error Handling

| Error | Behavior |
|-------|----------|
| Host not installed | `connectNative` throws, caught by try/catch |
| Host crashes | `onDisconnect` fires, auto-reconnect after 5s |
| Timeout | Reject promise, log error |
| Invalid response | Ignore, log warning |

## Security Considerations

- Native messaging uses `allowed_origins` — only your extension can connect
- No sensitive data transmitted — only track metadata
- Host application runs with user's privileges
- Pipe is local (stdin/stdout) — no network involved
