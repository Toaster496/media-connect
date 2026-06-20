/**
 * Global test setup.
 * Provides MediaSession, HTMLMediaElement, TextEncoder/TextDecoder mocks for jsdom.
 */

// ── TextEncoder/TextDecoder polyfill for jsdom ──
import { TextEncoder, TextDecoder } from 'node:util';
globalThis.TextEncoder = TextEncoder;
globalThis.TextDecoder = TextDecoder;

// ── No-op factory ──
const noop = () => {};

// ── MediaSession Mock ──
if (!globalThis.navigator.mediaSession) {
  Object.defineProperty(globalThis.navigator, 'mediaSession', {
    value: {
      metadata: null,
      playbackState: 'none',
      setActionHandler: noop,
      addEventListener: noop,
      removeEventListener: noop,
    },
    writable: true,
    configurable: true,
  });
}

// ── HTMLMediaElement Mock for jsdom ──
const mockVideoElement = {
  currentTime: 0,
  duration: 0,
  paused: true,
  playbackRate: 1,
  volume: 1,
  muted: false,
  src: '',
  play: () => Promise.resolve(undefined),
  pause: noop,
  load: noop,
  addEventListener: noop,
  removeEventListener: noop,
  dispatchEvent: () => true,
};

// Patch jsdom's HTMLMediaElement prototype
if (typeof HTMLMediaElement !== 'undefined') {
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    get() { return mockVideoElement.currentTime; },
    set(v) { mockVideoElement.currentTime = v; },
    configurable: true,
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'duration', {
    get() { return mockVideoElement.duration; },
    set(v) { mockVideoElement.duration = v; },
    configurable: true,
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
    get() { return mockVideoElement.paused; },
    set(v) { mockVideoElement.paused = v; },
    configurable: true,
  });
  HTMLMediaElement.prototype.play = mockVideoElement.play;
  HTMLMediaElement.prototype.pause = mockVideoElement.pause;
  HTMLMediaElement.prototype.load = mockVideoElement.load;
}

// ── IntersectionObserver Mock ──
if (!globalThis.IntersectionObserver) {
  globalThis.IntersectionObserver = class {
    constructor() { this.observe = noop; this.disconnect = noop; }
  };
}

// ── ResizeObserver Mock ──
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    constructor() { this.observe = noop; this.disconnect = noop; }
  };
}
