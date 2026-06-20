# Detection Pipeline

MediaConnect uses a four-layer detection strategy to reliably identify media playback on SoundCloud and YouTube. Each layer provides different information, and results are merged with priority ordering.

## Overview

```
Layer 1 (best)  →  Media Session API
                       Browser-native metadata set by the page
Layer 2        →  HTML5 Media Element
                       Direct video/audio element properties
Layer 3        →  Site-Specific DOM
                       CSS selectors for structured data
Layer 4 (fall)  →  Title Parsing
                       document.title as last resort
```

Higher-priority layers override lower ones. If Layer 1 provides a title, Layer 3's DOM query is ignored for that field.

## Layer 1: Media Session API

**Reliability:** Highest
**Availability:** When the page sets `navigator.mediaSession.metadata`

The Media Session API is the browser-native way for pages to report media metadata. When SoundCloud or YouTube set `navigator.mediaSession.metadata`, the content script reads it.

### How It Works

1. `page-world.js` patches the `navigator.mediaSession.metadata` setter in the main world
2. When the page sets metadata, the patched setter posts a `MEDIA_SESSION_UPDATE` message
3. `content.js` receives the message and re-reads `navigator.mediaSession.metadata` in its isolated world

### Data Extracted

| Field | Source |
|-------|--------|
| Title | `metadata.title` |
| Artist | `metadata.artist` |
| Album | `metadata.album` |
| Artwork | `metadata.artwork[0].src` |

### Advantages

- Set by the page itself — always accurate
- Works even when DOM changes
- Includes artwork at high resolution

### Limitations

- Not always set (depends on site implementation)
- May be cleared when playback stops
- Artwork may be blocked by CORS in isolated world

## Layer 2: HTML5 Media Element

**Reliability:** High
**Availability:** When `<video>` or `<audio>` elements exist

Direct inspection of media elements on the page.

### Data Extracted

| Field | Source |
|-------|--------|
| Current time | `video.currentTime` |
| Duration | `video.duration` |
| Paused state | `video.paused` |
| Playback rate | `video.playbackRate` |
| Volume | `video.volume` |
| Muted | `video.muted` |

### Duration Filtering

Special handling for different content types:

| Content Type | Duration Behavior |
|---|---|
| Normal video | Finite duration (e.g., 3600s for 1hr) |
| Live stream | `Infinity` — filtered out |
| Short | Short duration + URL/DOM indicators — filtered out |

### Advantages

- Always available when media is playing
- Precise timing data for progress bar
- Playback state is authoritative

### Limitations

- No metadata (title, artist)
- Multiple media elements on page
- Duration may be 0 before metadata loads

## Layer 3: Site-Specific DOM

**Reliability:** Medium
**Availability:** When the page DOM contains expected selectors

CSS selectors target specific elements that contain media metadata.

### SoundCloud Selectors

| Data | Selector | Notes |
|------|----------|-------|
| Title | `.playbackSoundBadge__titleLink span` | May include "by Artist" suffix |
| Artist | `.playbackSoundBadge__lightLink` | Separate from title |
| Artwork | `.playbackSoundBadge__avatar img` | Upgraded to 500x500 |
| Play/Pause | `.playControl` | Toggle button |
| Next | `.skipControl__next` | |
| Previous | `.skipControl__previous` | |
| Ad indicator | `.adIndicator` | Filters out ads |

### YouTube Selectors

| Data | Selector | Notes |
|------|----------|-------|
| Title | `h1.ytd-watch-metadata` | Most reliable on watch pages |
| Channel | `ytd-video-owner-renderer #channel-name a` | |
| Artwork | YouTube thumbnail URL | Built from video ID |
| Play/Pause | `video.play()` / `video.pause()` | Direct API call |
| Next | `.ytp-next-button` | |
| Previous | `history.back()` | No native prev button |
| Ad overlay | `.ytp-ad-player-overlay` | |
| Ad skip button | `.ytp-ad-skip-button` | |
| Live badge | `.ytp-live-badge` | |
| Live chat | `yt-live-chat-renderer` | |
| Shorts renderer | `ytd-reel-video-renderer` | |

### Advantages

- Rich metadata (title, artist, artwork)
- Site-specific features (ad detection, skip filtering)
- Works even without Media Session API

### Limitations

- DOM selectors can break when sites update their UI
- Requires maintenance when sites change
- May not be available on all page types

## Layer 4: Title Parsing

**Reliability:** Lowest
**Availability:** Always (every page has a title)

Last resort when no structured data is available. Parses `document.title` using known patterns.

### Parsing Rules

| Site | Pattern | Example |
|------|---------|---------|
| SoundCloud | `Artist - Title` | `Daft Punk - One More Time` |
| SoundCloud | `Title by Artist` | `One More Time by Daft Punk` |
| SoundCloud | Strip suffix | Remove ` \| SoundCloud` |
| YouTube | Strip suffix | Remove ` - YouTube` |
| Unknown | Raw title | Use as-is |

### YouTube Video ID Extraction

Used for thumbnail URL generation:

| URL Format | Extraction Method |
|---|---|
| `youtube.com/watch?v=ABC123DEF01` | Query param `v` |
| `youtu.be/ABC123DEF01` | Path segment |
| `youtube.com/embed/ABC123DEF01` | Path segment |
| `youtube.com/shorts/ABC123DEF01` | Path segment |

All IDs validated as 11 characters matching `[A-Za-z0-9_-]{11}`.

### Thumbnail URL

```
https://img.youtube.com/vi/{VIDEO_ID}/hqdefault.jpg
```

### Advantages

- Always available
- No DOM dependencies
- Works on any site

### Limitations

- Unreliable (titles vary)
- No artist separation
- No artwork
- No playback controls

## Merge Strategy

Results from all four layers are merged with priority ordering:

```javascript
// Pseudocode
const merged = {
  title:    layer1.title || layer3.title || layer4.title || null,
  artist:   layer1.artist || layer3.artist || layer4.artist || null,
  artwork:  layer1.artwork || layer3.artwork || null,
  duration: layer2.duration || null,
  currentTime: layer2.currentTime || null,
  paused:   layer2.paused ?? null,
  site:     detectedSite,
  source:   highestLayerThatProvidedData,
};
```

## Debouncing

Updates are debounced at **500ms** to prevent rapid-fire messages:

- Media Session changes can fire rapidly during seeking
- DOM mutations can trigger multiple events
- Title changes on SPAs happen in bursts

The debounce timer resets on each new update, ensuring only the final state is sent.

## SPA Navigation Detection

SoundCloud and YouTube are Single Page Applications (SPAs). Page content changes without full reloads.

### Detection Method

`page-world.js` overrides the History API:

```javascript
// In page-world.js (main world)
const originalPushState = history.pushState;
history.pushState = function (...args) {
  originalPushState.apply(this, args);
  window.postMessage({ type: 'NAVIGATE', url: location.href }, '*');
};
```

### Response Flow

1. User navigates to new track/video
2. `page-world.js` detects `pushState` call
3. Posts `NAVIGATE` message to content script
4. Content script clears current state
5. Waits for new media elements to appear
6. Detection pipeline runs on new content
