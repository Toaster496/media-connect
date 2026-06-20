# Privacy Policy for MediaConnect

**Last updated:** 2026-06-19

## Overview

MediaConnect is a Chrome extension that tracks media playback on SoundCloud and YouTube. It shows a now-playing dashboard with controls, album art, and progress information.

## What Data Does MediaConnect Collect?

**Short answer: MediaConnect collects almost nothing, and never sends data to external servers.**

### Data Stored Locally (in your browser):

1. **Your preferences** — which sites you've enabled tracking for, YouTube filter preferences. Stored in `chrome.storage.sync` (synced across your Chrome devices if you have Chrome Sync enabled).

2. **Active media state** — the title, artist, and playback state of the media currently playing. Stored in `chrome.storage.local` only (never leaves your device). This data is used to render the popup dashboard.

3. **Error logs** — if something goes wrong, a small error log (max 50 entries) is stored locally for debugging. Never sent anywhere.

### Data That Is NEVER Collected:

- No browsing history
- No analytics or telemetry
- No user accounts
- No passwords or cookies
- No media content or audio/video data
- No data sent to any external server

## Third-Party Services

MediaConnect operates **only** on:
- `soundcloud.com` (if enabled by you)
- `youtube.com` (if enabled by you)

The extension does not contact any other domains. No analytics SDKs, no CDN dependencies, no external APIs.

## Content Scripts & Permissions

| Permission | Why it's needed |
|---|---|
| `storage` | Save your site preferences and display current media state |
| `tabs` | Mediate messages between popup, background, and content scripts on your media tabs |
| `scripting` | (Re)inject content scripts when the extension updates |
| `alarms` | Maintain background service worker liveness in MV3 |

## Discord Rich Presence (v1.1, optional)

A native messaging bridge for Discord Rich Presence is scaffolded. If you install the bridge:
- Media title/artist is sent to a local desktop application
- That application connects to Discord on your behalf
- No data is sent through any intermediate server

## Changes to This Policy

We will update this policy if data practices change. Any significant changes will be communicated via the extension update notes.

## Contact

This extension is open source. Review the code, file issues, or contribute via the project repository.

---

**TL;DR**: All data stays on your device. No accounts, no servers, no tracking. Just media controls.
