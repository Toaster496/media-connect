# Architecture

MediaConnect follows a layered architecture with clear separation of concerns across Chrome extension contexts.

## Context Map

```
┌─────────────────────────────────────────────────────────────────┐
│                        Chrome Browser                            │
│                                                                  │
│  ┌─────────────────┐    ┌──────────────────────────────────┐   │
│  │   Page Context   │    │        Extension Context           │   │
│  │                  │    │                                    │   │
│  │  page-world.js   │    │  ┌──────────┐  ┌──────────────┐  │   │
│  │  (main world)    │◄──►│  │ content  │  │  background  │  │   │
│  │                  │    │  │  .js     │  │    .js       │  │   │
│  │  • history API   │    │  │(isolated)│  │ (service     │  │   │
│  │  • mediaSession  │    │  │          │  │  worker)     │  │   │
│  │  • DOM           │    │  └────┬─────┘  └──────┬───────┘  │   │
│  │                  │    │       │               │          │   │
│  └─────────────────┘    │  ┌────▼───────────────▼───────┐  │   │
│                          │  │     chrome.storage          │  │   │
│                          │  │  • .sync (settings)         │  │   │
│                          │  │  • .local (runtime state)   │  │   │
│                          │  └────────────┬───────────────┘  │   │
│                          │               │                  │   │
│                          │  ┌────────────▼───────────────┐  │   │
│                          │  │        popup.js            │  │   │
│                          │  │  • reads activeMedia       │  │   │
│                          │  │  • sends CONTROL messages  │  │   │
│                          │  └────────────────────────────┘  │   │
│                          │                                    │   │
│                          │  ┌────────────────────────────┐  │   │
│                          │  │       options.js           │  │   │
│                          │  │  • reads/writes settings   │  │   │
│                          │  │  • error log viewer        │  │   │
│                          │  └────────────────────────────┘  │   │
│                          └──────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## Extension Contexts

### Main World (`page-world.js`)

Runs in the page's own JavaScript context. Has access to page JS but NOT to Chrome APIs.

**Responsibilities:**
- Intercept `history.pushState`/`replaceState` for SPA navigation detection
- Patch `navigator.mediaSession.metadata` setter to observe changes
- Post hints to content script via `window.postMessage`

**Security note:** This script is untrusted from the extension's perspective. All data it produces is re-verified by the isolated world content script.

### Isolated World (`content.js`, `soundcloud.js`, `youtube.js`)

Runs in Chrome's isolated world. Has access to Chrome APIs (via `chrome.runtime`) but NOT to page JavaScript variables.

**Responsibilities:**
- Run the 4-layer media detection pipeline
- Merge results with priority ordering
- Debounce updates (500ms)
- Send `MEDIA_UPDATE` messages to background service worker
- Execute site-specific playback controls

### Service Worker (`background.js`)

Runs in the extension's service worker context. No DOM access. Has full Chrome API access.

**Responsibilities:**
- Maintain per-tab media state (`Map<tabId, tabState>`)
- Priority-based tab selection (playing > paused > stopped > none)
- Route `CONTROL` messages from popup to active tab's content script
- Debounced writes to `chrome.storage.local` (2000ms)
- Handle tab lifecycle events (close, navigate, discard)
- Recover state from storage on startup

### Popup (`popup.js`)

Runs in the extension popup context. Has DOM access and Chrome APIs.

**Responsibilities:**
- Read `activeMedia` from `chrome.storage.local`
- Render track info, artwork, progress, controls
- Send `CONTROL` messages to background
- Listen for `chrome.storage.onChanged` for real-time updates
- Manage inline toggle settings

### Options (`options.js`)

Runs in a full browser tab context. Has DOM access and Chrome APIs.

**Responsibilities:**
- Load and display all settings from `chrome.storage.sync`
- Bind toggle change handlers
- Display error log from `chrome.storage.local`
- Handle full reset (clear all storage)

## Data Flow

### Media Detection Flow

```
Page loads media
       │
       ▼
page-world.js detects:
  • Media Session metadata change
  • SPA navigation
       │
       ▼ (window.postMessage)
content.js receives hints
       │
       ▼
4-layer detection runs:
  1. navigator.mediaSession.metadata
  2. video/audio element properties
  3. Site DOM selectors
  4. document.title parsing
       │
       ▼ (merge + 500ms debounce)
MEDIA_UPDATE message → background.js
       │
       ▼
background.js updates tabStates Map
       │
       ▼ (2s debounced write)
chrome.storage.local.activeMedia → popup.js
```

### Control Flow

```
User clicks ⏸ in popup
       │
       ▼
popup.js sends CONTROL { action: 'playPause' }
       │
       ▼
background.js receives, identifies active tab
       │
       ▼
background.js sends CONTROL_FORWARD to content script in active tab
       │
       ▼
content.js executes site-specific control (e.g., video.pause())
       │
       ▼
Detection pipeline runs again → MEDIA_UPDATE → popup re-renders
```

## Storage Architecture

### `chrome.storage.sync` (User Settings)

Persists across devices. Limited to 8KB per item, 100KB total.

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `sc_enabled` | `boolean` | `true` | SoundCloud tracking enabled |
| `yt_enabled` | `boolean` | `true` | YouTube tracking enabled |
| `yt_skip_shorts` | `boolean` | `true` | Skip YouTube Shorts |
| `yt_skip_live` | `boolean` | `true` | Skip YouTube Live streams |

### `chrome.storage.local` (Runtime State)

Local to device. Limited to 10MB total.

| Key | Type | Description |
|-----|------|-------------|
| `activeMedia` | `Object` | Current media state for popup (title, artist, artwork, time, playing, site) |
| `tabStates` | `Object` | Map of tabId → media state |
| `errorLog` | `Array` | Timestamped error entries (max 50) |
| `settingsVersion` | `number` | Schema version for migrations |

## Build Pipeline

```
npm run build
    │
    ▼
scripts/build.js
    │
    ├── 1. Clean dist/ (rm -rf equivalent)
    ├── 2. Create subdirectories (content, popup, options, lib, icons, background)
    ├── 3. esbuild bundle entry-soundcloud.js → content/soundcloud.bundle.js (IIFE)
    ├── 4. esbuild bundle entry-youtube.js → content/youtube.bundle.js (IIFE)
    ├── 5. Copy page-world.js (not bundled — runs in main world)
    ├── 6. Copy popup/ files (html, js, css)
    ├── 7. Copy options/ files (html, js, css, welcome, privacy)
    ├── 8. Copy lib/ files (all .js)
    ├── 9. Copy background/background.js
    ├── 10. Copy icons/
    ├── 11. Copy PRIVACY.md
    └── 12. Copy manifest.json
```

## Module Dependencies

```
entry-soundcloud.js
  └── imports: content.js, soundcloud.js
        └── imports: lib/constants.js, lib/storage.js

entry-youtube.js
  └── imports: content.js, youtube.js
        └── imports: lib/constants.js, lib/storage.js

background.js
  └── imports: lib/constants.js, lib/storage.js, lib/discord-bridge.js

popup.js
  └── imports: lib/constants.js (inline)

options.js
  └── imports: lib/constants.js (inline)
```

## Service Worker Lifecycle

MV3 service workers are ephemeral — Chrome terminates them after ~30s of inactivity.

```
Install
  │
  ▼
onInstalled → open welcome.html
  │
  ▼
Startup (wake on event)
  │
  ▼
Recover state from chrome.storage.local
  │
  ▼
Listen for messages / storage changes
  │
  ▼
Suspend (after 30s idle)
  │
  ▼
Force-write state to storage before suspend
```

The `alarms` permission keeps the worker alive during active media sessions.
