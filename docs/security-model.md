# Security Model

MediaConnect follows a defense-in-depth approach with three security boundaries: isolated world, main world, and storage.

## Threat Model

### Assets

- User media preferences and settings
- Runtime media state (what's currently playing)
- Extension functionality integrity

### Threats

- Malicious web pages accessing extension data or APIs
- Cross-site data leakage between tabs
- Storage corruption from invalid data
- Extension code injection via CSP bypass

### Trust Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│  UNTRUSTED                                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Page Context (main world)                           │   │
│  │  • website JavaScript                                │   │
│  │  • page-world.js (our code, but untrusted env)       │   │
│  │                                                      │   │
│  │  Can access: DOM only                                │   │
│  │  Cannot access: Chrome APIs, extension storage       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ═══════════════ postMessage (hints only) ═══════════════   │
│                                                             │
│  TRUSTED                                                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Extension Context (isolated world)                  │   │
│  │  • content.js, soundcloud.js, youtube.js             │   │
│  │  • background.js (service worker)                    │   │
│  │  • popup.js, options.js                              │   │
│  │                                                      │   │
│  │  Can access: Chrome APIs, extension storage, DOM     │   │
│  │  Cannot access: Page JavaScript variables            │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## Isolated World Boundary

### What It Is

Chrome extensions run content scripts in an **isolated world** — a separate JavaScript environment that shares the page's DOM but has its own:

- Global scope (`window`, `globalThis`)
- JavaScript built-ins (though these are shared)
- Variable storage

### Implications

| Capability | Content Script | Page JavaScript |
|------------|---------------|-----------------|
| Read DOM | Yes | Yes |
| Write DOM | Yes | Yes |
| Access page JS variables | No | Yes |
| Access Chrome APIs | Yes | No |
| Modify page prototypes | Yes (own copy) | Yes (shared) |
| Receive page events | Yes | Yes |

### Security Guarantees

1. **Page cannot read extension data** — A malicious web page cannot access `chrome.runtime`, `chrome.storage`, or any extension-scoped variables
2. **Page cannot send extension messages** — `chrome.runtime.sendMessage` is unavailable in page context
3. **Content script cannot be impersonated** — The isolated world's `chrome.runtime` is Chrome's genuine implementation

### DOM Sharing Risks

The shared DOM means:

- Page scripts can see DOM modifications made by content scripts
- Content scripts can see DOM modifications made by page scripts
- MutationObserver in content script fires for page DOM changes

**Mitigation:** Content scripts never store sensitive data in DOM attributes or text nodes.

## Main World Boundary

### What It Is

`page-world.js` is injected into the page's own JavaScript context via a `<script>` tag. It runs with full access to page JavaScript.

### Why We Need It

Some detection requires access to page JavaScript:

- `history.pushState`/`replaceState` override (SPA detection)
- `navigator.mediaSession.metadata` setter patch
- Access to page-internal state

### Security Properties

Since `page-world.js` runs in the untrusted page context, we treat everything it produces as **untrusted input**.

### Message Protocol

```
page-world.js ──window.postMessage──► content.js
                       │
                       ├── { type: 'NAVIGATE', url: string }
                       └── { type: 'MEDIA_SESSION_UPDATE', ... }
```

**Rules:**
1. Messages are hints only — never trusted data
2. Content script re-reads all APIs in its isolated world
3. No sensitive data flows through `postMessage`
4. Message origin is not validated (same-origin only by design)

### Content Script Verification

```javascript
// content.js receives hint from page-world.js
window.addEventListener('message', (event) => {
  if (event.data?.type === 'MEDIA_SESSION_UPDATE') {
    // DON'T trust event.data.title directly
    // DO re-read in isolated world:
    const metadata = navigator.mediaSession.metadata;
    if (metadata) {
      updateState({
        title: metadata.title,  // Read from trusted API
        artist: metadata.artist,
      });
    }
  }
});
```

## Storage Boundary

### Validation Strategy

All data written to `chrome.storage` passes through `src/lib/storage.js` which enforces:

1. **Key whitelisting** — Only known keys are accepted
2. **Type checking** — Each key has an expected type
3. **Range validation** — Numeric values checked against bounds
4. **Size limits** — Payloads capped to prevent abuse
5. **Schema versioning** — Future migrations supported

### Key Whitelist

```javascript
// From src/lib/constants.js
const VALID_KEYS = {
  sc_enabled: 'boolean',
  yt_enabled: 'boolean',
  yt_skip_shorts: 'boolean',
  yt_skip_live: 'boolean',
};
```

Unknown keys are silently rejected:

```javascript
// If storage contains { malicious_key: '...' },
// it's filtered out on read
```

### Storage Partitioning

| Storage Area | Contents | Access |
|-------------|----------|--------|
| `chrome.storage.sync` | User settings | Extension only |
| `chrome.storage.local` | Runtime state, error log | Extension only |
| `sessionStorage` | None used | — |
| `localStorage` | None used | — |

No web-accessible storage is used.

## Content Security Policy

The extension's CSP in `manifest.json`:

```
script-src 'self';
object-src 'self';
```

### Effects

| Allowed | Blocked |
|---------|---------|
| Scripts from extension package (`'self'`) | Inline scripts (`<script>...</script>`) |
| Same-origin resources | External CDN scripts |
| | `eval()` and similar |
| | Inline event handlers (`onclick=""`) |

### Compliance

All extension pages use external script files:

```html
<!-- Correct: external file -->
<script src="welcome.js"></script>

<!-- Would be blocked by CSP -->
<script>console.log('inline')</script>
```

## Permissions

### Principle of Least Privilege

| Permission | Justification | Scope |
|---|---|---|
| `storage` | Save settings and runtime state | Extension only |
| `tabs` | Route messages between contexts | Extension only |
| `scripting` | Re-inject on update | Extension only |
| `alarms` | Service worker keepalive | Extension only |
| `host_permissions` | Inject scripts | `*.soundcloud.com`, `*.youtube.com` |

### What's NOT Requested

| Permission | Why Not |
|---|---|
| `webRequest` | Not needed; content scripts handle detection |
| `cookies` | No cookie access needed |
| `history` | Not needed; content scripts handle SPA detection |
| `notifications` | No user notifications |
| `downloads` | No file downloads |
| `clipboardRead` / `clipboardWrite` | No clipboard access |

## Known Limitations

1. **DOM-based detection can break** — If SoundCloud or YouTube change their CSS selectors, detection may fail until selectors are updated
2. **Main-world script is untrusted** — `page-world.js` runs in page context; we mitigate by re-verifying all data
3. **Storage is local-only** — `chrome.storage.local` data is not synced across devices (by design for privacy)
4. **No remote code loading** — CSP prevents loading any external resources; all code ships with the extension
