# Communication Flow

This document describes how the different components of MediaConnect communicate with each other.

## Message Passing Overview

MediaConnect uses two Chrome extension messaging APIs:

| API | Pattern | Use Case |
|-----|---------|----------|
| `chrome.runtime.sendMessage` | Extension contexts | Content ↔ Background, Popup ↔ Background |
| `window.postMessage` | Same-origin worlds | page-world ↔ content (same tab) |

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Browser Tab                                  │
│                                                                      │
│  ┌─────────────────────┐         ┌──────────────────────────────┐   │
│  │   page-world.js      │         │     content.js                │   │
│  │   (main world)       │         │     (isolated world)          │   │
│  │                      │postMsg  │                               │   │
│  │  history.pushState  │────────►│  4-layer detection            │   │
│  │  mediaSession hook   │         │  state merging                │   │
│  │  DOM observation     │         │  500ms debounce               │   │
│  └─────────────────────┘         └──────────┬───────────────────┘   │
│                                              │                       │
│                                              │ chrome.runtime        │
│                                              │ .sendMessage          │
└──────────────────────────────────────────────┼───────────────────────┘
                                               │
                    ┌──────────────────────────▼─────────────────────┐
                    │              background.js                      │
                    │              (service worker)                    │
                    │                                                 │
                    │  • Multi-tab state management                   │
                    │  • Priority-based tab selection                 │
                    │  • Message routing                              │
                    │  • 2s debounced storage writes                  │
                    └───┬──────────────────────────────┬──────────────┘
                        │                              │
                        │ chrome.runtime              │ chrome.storage
                        │ .sendMessage                │ .local
                        │                              │
         ┌──────────────▼──────────┐    ┌──────────────▼─────────────┐
         │       popup.js           │    │    chrome.storage.local     │
         │                          │    │                             │
         │  • Renders dashboard     │    │  • activeMedia              │
         │  • Sends CONTROL msgs    │    │  • tabStates               │
         │  • Reads on load+change  │    │  • errorLog                │
         └──────────────────────────┘    └─────────────────────────────┘
```

## Message Types

### `MEDIA_UPDATE`

**Direction:** Content Script → Background Service Worker
**Method:** `chrome.runtime.sendMessage`

Reports media state detected on a page.

```typescript
{
  type: 'MEDIA_UPDATE',
  tabId: number,           // sender tab ID
  site: 'soundcloud' | 'youtube',
  title: string | null,
  artist: string | null,
  artwork: string | null,  // URL
  currentTime: number,     // seconds
  duration: number,        // seconds
  playing: boolean,
  source: 1 | 2 | 3 | 4,  // detection layer
}
```

### `CONTROL`

**Direction:** Popup → Background Service Worker
**Method:** `chrome.runtime.sendMessage`

Requests a playback control action.

```typescript
{
  type: 'CONTROL',
  action: 'playPause' | 'next' | 'prev',
}
```

### `CONTROL_FORWARD`

**Direction:** Background Service Worker → Content Script
**Method:** `chrome.tabs.sendMessage`

Forwards a control command to the content script in the active tab.

```typescript
{
  type: 'CONTROL_FORWARD',
  action: 'playPause' | 'next' | 'prev',
}
```

### `NAVIGATE`

**Direction:** page-world.js → content.js
**Method:** `window.postMessage`

Signals that SPA navigation occurred.

```typescript
{
  type: 'NAVIGATE',
  url: string,  // new page URL
}
```

### `MEDIA_SESSION_UPDATE`

**Direction:** page-world.js → content.js
**Method:** `window.postMessage`

Reports that Media Session metadata changed.

```typescript
{
  type: 'MEDIA_SESSION_UPDATE',
  title: string,
  artist: string,
  artwork: string,
}
```

## Control Flow Example

```
User clicks "Next" button in popup
       │
       ▼
popup.js: sendControl('next')
       │
       ▼
background.js: receives CONTROL { action: 'next' }
       │
       ├── Identifies active tab (highest priority playing tab)
       │
       ▼
background.js: tabs.sendMessage(tabId, { type: 'CONTROL_FORWARD', action: 'next' })
       │
       ▼
content.js: receives CONTROL_FORWARD
       │
       ├── SoundCloud: clicks .skipControl__next
       │   OR
       ├── YouTube: clicks .ytp-next-button
       │
       ▼
Site plays next track
       │
       ▼
Detection pipeline runs → MEDIA_UPDATE → background → storage → popup re-renders
```

## State Synchronization

### Popup ↔ Background

The popup reads state passively from `chrome.storage.local`:

1. On popup open: reads `activeMedia`
2. Listens to `chrome.storage.onChanged` for real-time updates
3. No direct message passing with background (storage-mediated)

### Background ↔ Content

Content scripts push updates to background:

1. Content detects media change
2. Debounces for 500ms
3. Sends `MEDIA_UPDATE` to background
4. Background updates `tabStates` Map
5. Background selects best tab
6. Debounces write to `chrome.storage.local` (2000ms)
7. Popup reads updated `activeMedia`

### Debounce Strategy

| Operation | Delay | Reason |
|-----------|-------|--------|
| Content → Background | 500ms | Prevent rapid-fire from DOM events |
| Background → Storage | 2000ms | Reduce writes during active playback |
| Popup render | Immediate | Read from storage, no debounce |

## Tab Lifecycle Handling

```
Tab Created
    │
    ▼
background.js: tabs.onCreated → initialize tab state
    │
    ▼
Tab URL Changed
    │
    ▼
background.js: tabs.onUpdated → check if still on media site
    │
    ├── Yes: continue tracking
    │
    └── No: clear tab state, re-evaluate active media
    │
    ▼
Tab Closed
    │
    ▼
background.js: tabs.onRemoved → remove from tabStates
    │
    ▼
Re-evaluate active media (next best tab or none)
```

## Error Handling

If a content script crashes or becomes unresponsive:

1. Background stops receiving `MEDIA_UPDATE` from that tab
2. Tab state becomes stale (no updates within expected interval)
3. Background removes stale tab after timeout
4. Active media re-evaluates to next best tab
5. Popup shows updated state or "Nothing playing"
