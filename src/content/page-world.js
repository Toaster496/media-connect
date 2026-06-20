/**
 * page-world.js — Runs in the MAIN world (page's own JS context).
 *
 * Injected by the content script via a <script> element.
 * Intercepts SPA navigation and Media Session metadata changes,
 * then posts messages back to the content script's isolated world.
 *
 * SECURITY: All messages are hints only. The content script re-reads
 * all APIs in its own isolated world and sanitizes all strings.
 */

(function () {
  'use strict';

  // ── Idempotency Guard ──
  if (window.__MC_PAGE_WORLD__) return;
  window.__MC_PAGE_WORLD__ = true;

  const SOURCE = 'mc-page';

  // ── SPA Navigation Interception ──

  const origPushState = history.pushState.bind(history);
  const origReplaceState = history.replaceState.bind(history);

  function notifyNavigation() {
    window.postMessage({ source: SOURCE, type: 'NAVIGATE' }, '*');
  }

  history.pushState = function (...args) {
    const result = origPushState.apply(this, args);
    notifyNavigation();
    return result;
  };

  history.replaceState = function (...args) {
    const result = origReplaceState.apply(this, args);
    notifyNavigation();
    return result;
  };

  window.addEventListener('popstate', notifyNavigation);

  // ── Media Session Metadata Interception ──

  function postMediaSessionSnapshot() {
    try {
      const ms = navigator.mediaSession;
      if (!ms) return;

      const metadata = ms.metadata;
      window.postMessage(
        {
          source: SOURCE,
          type: 'MEDIA_SESSION_UPDATE',
          payload: metadata
            ? {
                title: metadata.title || null,
                artist: metadata.artist || null,
                album: metadata.album || null,
                artwork: Array.isArray(metadata.artwork)
                  ? metadata.artwork.map((a) => ({
                      src: a.src || '',
                      sizes: a.sizes || '',
                      type: a.type || '',
                    }))
                  : [],
              }
            : null,
        },
        '*'
      );
    } catch {
      // Silently fail — content script falls back to other detection layers
    }
  }

  // Patch MediaSession.metadata setter to observe changes
  try {
    const ms = navigator.mediaSession;
    if (ms) {
      const descriptor = Object.getOwnPropertyDescriptor(ms, 'metadata');
      if (descriptor && descriptor.set) {
        const origSet = descriptor.set;
        const origGet = descriptor.get;
        Object.defineProperty(ms, 'metadata', {
          set(value) {
            origSet.call(this, value);
            postMediaSessionSnapshot();
          },
          get() {
            return origGet.call(this);
          },
          configurable: true,
        });
      }
    }
  } catch {
    // Patching failed — content script uses HTML5 element + DOM detection
  }

  // ── Initial Snapshot ──
  // Send current Media Session state immediately in case it was set before we loaded
  postMediaSessionSnapshot();
})();
