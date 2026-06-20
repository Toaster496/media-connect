<div align="center">

# MediaConnect

**Beautiful now-playing for SoundCloud & YouTube.**

A Chrome extension (Manifest V3) that tracks media playback and displays a rich dashboard with album art, track info, progress bar, and playback controls.

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-34A853)](https://developer.chrome.com/docs/extensions/mv3/)
[![Tests](https://img.shields.io/badge/Tests-Jest-99424A)](https://jestjs.io/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

---

## Table of Contents

- [Features](#features)
- [Supported Sites](#supported-sites)
- [Demo](#demo)
- [Installation](#installation)
- [Architecture](#architecture)
- [Detection Pipeline](#detection-pipeline)
- [Communication Flow](#communication-flow)
- [Discord Rich Presence](#discord-rich-presence)
- [Security Model](#security-model)
- [Permissions](#permissions)
- [Development](#development)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Changelog](#changelog)
- [Privacy](#privacy)
- [License](#license)

---

## Features

- **Now-Playing Dashboard** — A 360px popup with blurred artwork background, track title, artist name, progress bar with elapsed/total time, and prev/play/next controls
- **Selective Tracking** — Enable or disable SoundCloud and YouTube independently via popup toggles or the full options page
- **Smart Detection** — Four-layer detection strategy: Media Session API, HTML5 media element, site-specific DOM selectors, and title parsing as fallback
- **YouTube Filters** — Automatically skips Shorts, Live streams, and Ads so only long-form video playback is tracked
- **Multi-Tab Aware** — Priority state machine selects the best tab when multiple tabs have media (playing > paused > stopped > none)
- **SPA Navigation** — Detects page changes on SoundCloud and YouTube without full reloads via main-world script injection
- **Zero Runtime Dependencies** — The extension is completely self-contained; no external services, no CDNs, no tracking
- **Private by Default** — All data stored locally via `chrome.storage`. No analytics, no external servers, no data leaves your device
- **Discord Rich Presence** — Native messaging bridge scaffolded for v1.1 (optional, requires local companion app)
- **Dark Theme** — Consistent dark UI (#1a1a2e base) across popup, options, and welcome pages
- **Error Logging** — Capped local error log (50 entries) viewable in the options debug section

## Supported Sites

| Site | Detection Layers | Controls | Filters |
|------|-----------------|----------|---------|
| **SoundCloud** | Media Session + DOM + Title | Play/Pause, Next, Prev | Ad detection |
| **YouTube** | Media Session + DOM + Title | Play/Pause, Next, Prev | Shorts, Live, Ads |

### YouTube Filtering Details

YouTube content is filtered aggressively to only track long-form videos:

- **Shorts** — Detected via URL path `/shorts/`, `ytd-reel-video-renderer` DOM presence, or URL query parameter. Can be toggled in settings.
- **Live Streams** — Detected via infinite duration, live badge elements, or presence of live chat.
- **Ads** — Detected via `.ytp-ad-player-overlay`, skip button, or ad badge elements.

## Demo

```
┌─────────────────────────────────────┐
│  ⚡ MediaConnect                     │
│  ┌─────────────────────────────┐    │
│  │  [Blurred Artwork Background]│    │
│  │  Song Title                  │    │
│  │  Artist Name                  │    │
│  │  ═══════●══════════ 1:23/3:45│    │
│  │  ⏮    ▶/⏸    ⏭              │    │
│  │  🔵 SoundCloud               │    │
│  └─────────────────────────────┘    │
│  [✓] SoundCloud  [✓] YouTube        │
│  Options                            │
└─────────────────────────────────────┘
```

## Installation

### From Source (Development)

```bash
# Clone the repository
git clone https://github.com/your-username/media-connect.git
cd media-connect

# Install dev dependencies
npm install

# Build the extension (bundles content scripts, copies assets to dist/)
npm run build

# Load in Chrome:
# 1. Navigate to chrome://extensions
# 2. Enable "Developer mode" (top-right toggle)
# 3. Click "Load unpacked"
# 4. Select the dist/ folder
```

### From Chrome Web Store

*(Published link coming soon)*

### Updating

After `npm run build`, click the refresh icon on the extension card in `chrome://extensions` to load the latest build.

## Architecture

### Project Structure

```
media-connect/
├── src/
│   ├── lib/                  # Shared utilities
│   │   ├── constants.js      # Site configs, message types, defaults, storage keys
│   │   ├── storage.js        # Validated chrome.storage wrapper with versioning
│   │   ├── parsing.js        # Title parsing, YouTube ID extraction, thumbnails
│   │   └── discord-bridge.js # Native messaging bridge (v1.1 scaffold)
│   ├── content/              # Content scripts (injected into pages)
│   │   ├── page-world.js     # Main-world: SPA nav detection, Media Session patch
│   │   ├── content.js        # Shared 4-layer detection pipeline
│   │   ├── soundcloud.js     # SoundCloud-specific detector & controls
│   │   ├── youtube.js        # YouTube-specific detector & controls
│   │   ├── entry-soundcloud.js  # esbuild entry → soundcloud.bundle.js
│   │   └── entry-youtube.js      # esbuild entry → youtube.bundle.js
│   ├── background/
│   │   └── background.js     # Service worker: state management, message routing
│   ├── popup/
│   │   ├── popup.html        # Dashboard UI
│   │   ├── popup.js          # UI controller, storage reader, control sender
│   │   └── popup.css         # Dark theme styles
│   ├── options/
│   │   ├── options.html      # Full-page settings
│   │   ├── options.js        # Settings controller, error log viewer
│   │   ├── options.css       # Options page styles
│   │   ├── welcome.html      # First-install welcome page
│   │   ├── welcome.js        # Welcome page controller
│   │   └── privacy.html      # Standalone privacy policy
│   └── icons/                # 16x16, 48x48, 128x128 PNG icons
├── scripts/
│   ├── build.js              # esbuild bundling + asset copy → dist/
│   └── package.js            # ZIP creation for Chrome Web Store
├── tests/
│   ├── unit/                 # Unit tests (constants, parsing, storage, discord-bridge)
│   ├── integration/          # Integration tests (popup DOM structure)
│   ├── fixtures/             # HTML fixtures for DOM-based testing
│   └── setup.js              # Global test setup (polyfills, mocks)
├── docs/                     # Extended documentation
├── manifest.json             # Chrome MV3 extension manifest
├── package.json              # Node.js project config
├── eslint.config.js         # ESLint flat config
└── jest.config.js            # Jest test configuration
```

### Component Overview

| Component | Context | Purpose |
|-----------|---------|---------|
| `page-world.js` | Page main world | Intercepts history API, patches Media Session, sends hints to content script |
| `content.js` | Isolated world | Runs 4-layer detection, merges results, debounces updates to background |
| `soundcloud.js` | Isolated world | SoundCloud DOM selectors, ad detection, playback controls |
| `youtube.js` | Isolated world | YouTube DOM selectors, Shorts/Live/Ad filtering, playback controls |
| `background.js` | Service worker | Multi-tab state management, priority selection, message routing |
| `popup.js` | Extension popup | Renders dashboard, sends control commands, reads runtime state |
| `options.js` | Extension tab | Manages settings, error log, full reset |

## Detection Pipeline

Each site uses a **four-layer detection strategy** with priority ordering. Results from higher-priority layers override lower ones:

```
Priority 1 (highest):  Media Session API
                       └─ navigator.mediaSession.metadata
                       └─ Set by the page itself; most reliable

Priority 2:            HTML5 Media Element
                       └─ video.currentTime / video.duration / video.paused
                       └─ Direct element property access

Priority 3:            Site-Specific DOM
                       └─ SoundCloud: .playbackSoundBadge__titleLink
                       └─ YouTube: h1.ytd-watch-metadata
                       └─ CSS selectors for title, artist, artwork

Priority 4 (lowest):   Title Parsing
                       └─ document.title as last resort
                       └─ "Artist - Title" / "Title by Artist" formats
```

### Detection Flow

```
[Page Load]
    │
    ▼
[page-world.js] ─── Injects into main world
    │                ├─ Overrides history.pushState/replaceState
    │                └─ Patches navigator.mediaSession.metadata setter
    │
    ▼
[content.js] ──── Runs in isolated world (per site)
    │                ├─ Layer 1: Read navigator.mediaSession.metadata
    │                ├─ Layer 2: Query video/audio element properties
    │                ├─ Layer 3: Site-specific DOM queries
    │                └─ Layer 4: Parse document.title
    │
    ▼
[Merge & Debounce] ── 500ms debounce prevents rapid-fire updates
    │
    ▼
[MEDIA_UPDATE message] ──→ [background.js]
```

### Layer Details

#### Layer 1: Media Session API

The browser's native media metadata. When the page sets `navigator.mediaSession.metadata`, the content script reads it via the patched setter in `page-world.js`. This is the most reliable source because it's the page itself reporting what's playing.

#### Layer 2: HTML5 Media Element

Direct inspection of `<video>` and `<audio>` elements:
- `currentTime` — current playback position
- `duration` — total duration (Infinity for live streams)
- `paused` — playback state
- `playbackRate` — used to detect if media is actively playing

#### Layer 3: Site-Specific DOM

When Media Session is unavailable (e.g., site doesn't set it), the content script falls back to DOM queries:

**SoundCloud selectors:**
| Data | Selector |
|------|----------|
| Title | `.playbackSoundBadge__titleLink span` |
| Artist | `.playbackSoundBadge__lightLink` |
| Artwork | `.playbackSoundBadge__avatar` (upgraded to 500x500) |
| Play/Pause | `.playControl` |
| Next | `.skipControl__next` |
| Previous | `.skipControl__previous` |
| Ad indicator | `.adIndicator` |

**YouTube selectors:**
| Data | Selector |
|------|----------|
| Title | `h1.ytd-watch-metadata` |
| Channel | `ytd-video-owner-renderer #channel-name a` |
| Artwork | YouTube thumbnail URL from video ID |
| Play/Pause | `video.play()` / `video.pause()` |
| Next | `.ytp-next-button` |
| Previous | `history.back()` |

#### Layer 4: Title Parsing

Last resort when no structured data is available. Parses `document.title`:
- SoundCloud: `"Artist - Title"` or `"Title by Artist"` formats
- YouTube: strips `" - YouTube"` suffix
- Unknown sites: raw title as-is

## Communication Flow

```
                    ┌──────────────────────┐
                    │   SoundCloud/YouTube  │
                    │        Page           │
                    └──────────┬───────────┘
                               │ postMessage (hints only)
                    ┌──────────▼───────────┐
                    │   page-world.js       │
                    │   (main world)        │
                    │  • SPA navigation     │
                    │  • Media Session hook │
                    └──────────┬───────────┘
                               │ window.postMessage
                    ┌──────────▼───────────┐
                    │   content.js          │
                    │   (isolated world)    │
                    │  • 4-layer detection  │
                    │  • State merging      │
                    │  • 500ms debounce     │
                    └──────────┬───────────┘
                               │ chrome.runtime.sendMessage
                    ┌──────────▼───────────┐
                    │   background.js       │
                    │   (service worker)    │
                    │  • Multi-tab state    │
                    │  • Priority selection │
                    │  • 2s debounced write │
                    └───┬───────────┬──────┘
                        │           │
              ┌─────────▼──┐  ┌─────▼────────┐
              │  popup.js  │  │ chrome.storage│
              │  (popup)   │  │   .local      │
              │ • Render   │  │ • activeMedia │
              │ • Controls │  │ • tabStates   │
              └────────────┘  └───────────────┘
```

### Message Types

| Type | Direction | Purpose |
|------|-----------|---------|
| `MEDIA_UPDATE` | Content → Background | Reports media state (title, artist, artwork, time, playing) |
| `CONTROL` | Popup → Background | Playback command (playPause, next, prev) |
| `CONTROL_FORWARD` | Background → Content | Forwards control command to active tab's content script |
| `NAVIGATE` | page-world → Content | Signals SPA navigation occurred |
| `MEDIA_SESSION_UPDATE` | page-world → Content | Reports Media Session metadata change |

### State Priority

When multiple tabs report media state, the background service worker selects the "best" tab:

1. **Playing** — actively playing media (highest priority)
2. **Paused** — media loaded but paused
3. **Stopped** — media loaded but not playing
4. **None** — no media detected (lowest priority)

Ties are broken by most recent update timestamp.

## Discord Rich Presence

> **Status: Scaffolded for v1.1** — The bridge code exists in `src/lib/discord-bridge.js` but is not invoked by the background script in v1.0.

MediaConnect includes a Chrome Native Messaging bridge for optional Discord Rich Presence integration. This requires a local companion application registered as `com.mediaconnect.bridge`.

### Protocol v1.0.0

JSON messages over Chrome Native Messaging framing (32-bit LE length prefix):

| Message | Direction | Fields |
|---------|-----------|--------|
| `handshake` | Extension → Host | `version`, `protocol` |
| `handshake_ack` | Host → Extension | `version` |
| `setActivity` | Extension → Host | `details`, `state`, `startTimestamp`, `endTimestamp`, `largeImageKey` |
| `clearActivity` | Extension → Host | — |
| `ping` / `pong` | Both | — |

### String Limits

| Field | Max Length |
|-------|-----------|
| `details` | 128 chars |
| `state` | 128 chars |
| `largeImageKey` | 256 chars |

### Behavior

- **Auto-reconnect** — Reconnects 5 seconds after unexpected disconnect
- **Message queuing** — Messages sent before handshake are queued and flushed on connect
- **Timeout** — 5-second timeout on request-response message pairs
- **Truncation** — All strings are automatically capped to protocol limits

See `docs/discord-bridge.md` for full protocol specification.

## Security Model

MediaConnect follows a defense-in-depth approach across three security boundaries:

### Isolated World Boundary

Content scripts run in Chrome's **isolated world** — a separate JavaScript environment that shares the page's DOM but not its JavaScript context. This means:

- Content scripts **cannot access** page JavaScript variables, functions, or frameworks
- Page JavaScript **cannot access** content script variables or Chrome APIs
- Only the DOM is shared (read-only from page JS perspective)

### Main World Boundary

`page-world.js` runs in the page's own JavaScript context. It has limited responsibilities:

- Intercepts `history.pushState`/`replaceState` for SPA navigation detection
- Patches `navigator.mediaSession.metadata` setter to observe changes
- Sends **hint messages** only — never trusts data from the page

All hints are re-verified by `content.js` in the isolated world by re-reading APIs directly.

### Storage Boundary

The storage layer (`src/lib/storage.js`) enforces strict validation:

- **Explicit key whitelisting** — Only known setting keys are accepted; unknown keys are rejected
- **Type validation** — Each key has an expected type; mismatches are rejected
- **Range validation** — Numeric values are checked against min/max bounds
- **Size limits** — Storage payloads are capped to prevent abuse
- **Versioning** — Storage schema version is tracked; migrations can be applied

### Permissions Justification

| Permission | Justification |
|---|---|
| `storage` | Save user preferences (sync) and runtime media state (local) |
| `tabs` | Mediate messages between popup, background, and content scripts |
| `scripting` | Re-inject content scripts into existing tabs on extension update |
| `alarms` | Keep MV3 service worker alive for reliable media tracking |
| `host_permissions` | Inject content scripts only into SoundCloud and YouTube |

### Content Security Policy

The extension uses a strict CSP in `manifest.json`:

```
script-src 'self';
object-src 'self';
```

This prevents loading any external scripts or resources, ensuring the extension is fully self-contained.

## Permissions

| Permission | Scope | Purpose |
|---|---|---|
| `storage` | — | Persist settings and runtime state |
| `tabs` | — | Tab lifecycle and message passing |
| `scripting` | — | Content script injection on update |
| `alarms` | — | Service worker keepalive |
| `https://*.soundcloud.com/*` | Host | SoundCloud content scripts + page-world |
| `https://*.youtube.com/*` | Host | YouTube content scripts + page-world |

## Development

### Prerequisites

- **Node.js** 18+ (for native ES modules and esbuild)
- **npm** 9+
- **Chrome** 114+ (matches esbuild build target)

### Setup

```bash
git clone https://github.com/your-username/media-connect.git
cd media-connect
npm install
```

### Build Commands

| Command | Description |
|---------|-------------|
| `npm run build` | Clean dist/, bundle content scripts with esbuild, copy all assets |
| `npm run build:watch` | Same with file watching (esbuild `--watch`) |
| `npm run test` | Run Jest test suite with coverage |
| `npm run test:watch` | Jest in watch mode |
| `npm run lint` | ESLint on `src/` and `tests/` |
| `npm run format` | Prettier formatting on `src/` and `tests/` |
| `npm run package` | Full pipeline: lint → test → build → ZIP |

### Build Pipeline

1. **Clean** — Remove and recreate `dist/`
2. **Bundle** — esbuild bundles `entry-soundcloud.js` and `entry-youtube.js` into IIFE format targeting Chrome 114
3. **Copy static** — Copy `page-world.js`, popup, options, lib, background, icons, manifest, and PRIVACY.md to `dist/`
4. **Output** — `dist/` is a loadable unpacked Chrome extension

### Packaging

`scripts/package.js` creates a ZIP file using Node's built-in `zlib` with manual ZIP format construction (including CRC32 checksums). No external ZIP library needed.

Output: `media-connect-v1.0.0.zip` (approximately 31.6 KB)

### Loading in Chrome

1. Run `npm run build`
2. Navigate to `chrome://extensions`
3. Enable **Developer mode** (top-right)
4. Click **Load unpacked**
5. Select the `dist/` folder
6. Pin the extension for quick access

### Project Configuration

**`package.json`** — ES module (`"type": "module"`), scripts, dev dependencies
**`eslint.config.js`** — Flat config, ES2022, no semicolons enforcement off
**`jest.config.js`** — jsdom environment, ESM support via `--experimental-vm-modules`

## Testing

### Test Structure

```
tests/
├── setup.js                    # Global setup: polyfills, mocks
├── unit/
│   ├── constants.test.js       # Constants validation
│   ├── parsing.test.js         # Title parsing, ID extraction, thumbnails
│   ├── storage.test.js         # Storage get/save/validation
│   └── discord-bridge.test.js  # Bridge connect/disconnect/messaging
├── integration/
│   └── popup.test.js           # Popup DOM structure verification
└── fixtures/
    ├── soundcloud.html         # SoundCloud DOM fixture
    ├── youtube.html            # YouTube DOM fixture
    └── youtube-shorts.html     # YouTube Shorts DOM fixture
```

### Running Tests

```bash
# Full suite with coverage
npm run test

# Watch mode
npm run test:watch

# Single file
npx jest tests/unit/parsing.test.js

# Coverage report
npx jest --coverage
```

### Test Strategy

- **Unit tests** — Pure logic testing with mocked Chrome APIs (jest-chrome)
- **Integration tests** — Load popup HTML in JSDOM, verify DOM structure and element types
- **Fixtures** — Real DOM snapshots from SoundCloud and YouTube for selector testing
- **Coverage** — Collected across `src/` directory

### Chrome API Mocking

Tests use `jest-chrome` which provides Proxy-based mocks for:
- `chrome.runtime.sendMessage`
- `chrome.storage.sync` / `chrome.storage.local`
- `chrome.runtime.connectNative`
- `chrome.tabs`, `chrome.alarms`, etc.

## Troubleshooting

### Common Issues

#### Extension doesn't detect media

1. **Check site enablement** — Open the popup and verify the site toggle is ON
2. **Check YouTube filters** — Shorts, Live, and Ads are filtered by default
3. **Refresh the page** — Content scripts may need a page reload after installation
4. **Check the console** — Open `chrome://extensions`, click "Service Worker" on the extension card, check for errors

#### Popup shows "Nothing playing"

1. Media must be actively playing (not just loaded)
2. The site must be enabled in popup settings
3. The tab must have been navigated after extension installation
4. Check that the site is a supported domain (not `music.youtube.com`)

#### CSP errors in console

All inline scripts have been moved to external files. If you see CSP errors:
1. Run `npm run build` to get the latest dist/
2. Reload the extension in `chrome://extensions`
3. If developing, ensure no inline `<script>` blocks exist in HTML files

#### Extension icon is gray

- The extension is active but no media is detected
- Media must be playing on a supported site
- Check that the site is enabled in settings

#### Settings don't persist

- Settings are stored in `chrome.storage.sync` (synced across devices)
- Check that the extension has the `storage` permission
- Verify no errors in the service worker console

### Debug Mode

The options page includes a **Debug** section that shows:
- Recent error log entries (up to 50)
- Timestamps for each entry
- Error context (which component failed)

### Reporting Bugs

1. Check the service worker console: `chrome://extensions` → extension card → "Service Worker" link
2. Check the background page console for errors
3. Include Chrome version, OS, and steps to reproduce
4. Open an issue at the repository

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Quick Start

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Run tests: `npm run test`
5. Run lint: `npm run lint`
6. Build: `npm run build`
7. Submit a pull request

### Code Style

- ES2022, ES modules (`import`/`export`)
- No semicolons (Prettier default)
- Descriptive variable names
- JSDoc for public functions
- Tests for new features

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for version history.

## Privacy

MediaConnect is private by default. See [PRIVACY.md](PRIVACY.md) for full details.

**TL;DR:** No data leaves your device. All settings and runtime state are stored locally via `chrome.storage`. No analytics, no tracking, no external servers.

## License

MIT License — see [LICENSE](LICENSE) for details.
