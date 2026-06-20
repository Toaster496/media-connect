/**
 * content.js — Shared detection pipeline.
 * Runs in the ISOLATED world (content script context).
 *
 * Detection priority:
 *   1. Media Session API (read in isolated world)
 *     2. HTML5 Media Element
 *   3. Site-specific DOM selectors (registered by site modules)
 *   4. document.title parsing (last resort)
 */

import { MSG, SITES, MEDIA_SEND_DEBOUNCE_MS } from '../lib/constants.js';
import { parseTitleForSite } from '../lib/parsing.js';
import { getSettings } from '../lib/storage.js';

// ── Idempotency ──
if (window.__MC_CONTENT_INSTALLED__) {
  throw new Error('MC content script already installed — skipping re-init');
}
window.__MC_CONTENT_INSTALLED__ = true;

// ── Site Detector Registry ──
// Each site module (soundcloud.js, youtube.js) registers here.
const siteDetectors = {};

export function registerSiteDetector(domain, detector) {
  siteDetectors[domain] = detector;
}

function getCurrentDomain() {
  return window.location.hostname.replace(/^www\./, '');
}

function getDetectorForDomain(domain) {
  const clean = domain.replace(/^www\./, '');
  if (clean.includes(SITES.SOUNDCLOUD.domain)) return siteDetectors[SITES.SOUNDCLOUD.id];
  if (clean.includes(SITES.YOUTUBE.domain)) return siteDetectors[SITES.YOUTUBE.id];
  return null;
}

// ── State ──
let currentMedia = null;
let mediaElement = null;
let sendTimer = null;
let abortController = null;

// ── Media Session Reader (Layer 1 — reads in isolated world) ──

function readMediaSession() {
  try {
    const ms = navigator.mediaSession;
    if (!ms || !ms.metadata) return null;
    const m = ms.metadata;
    return {
      title: sanitizeString(m.title),
      artist: sanitizeString(m.artist),
      album: sanitizeString(m.album),
      artwork: (m.artwork || [])
        .filter((a) => a.src && a.src.startsWith('http'))
        .map((a) => ({
          src: String(a.src),
          sizes: String(a.sizes || ''),
          type: String(a.type || ''),
        })),
      playbackState: ms.playbackState || 'none',
    };
  } catch {
    return null;
  }
}

// ── HTML5 Media Element (Layer 2) ──

function findMediaElement() {
  // Prefer <video> over <audio> (YouTube uses <video>, SoundCloud uses <audio>)
  const video = document.querySelector('video');
  if (video) return video;
  return document.querySelector('audio');
}

function readMediaElement() {
  const el = findMediaElement();
  if (!el) return null;
  return {
    currentTime: el.currentTime || 0,
    duration: isFinite(el.duration) ? el.duration : 0,
    paused: el.paused,
    ended: el.ended,
    src: el.src || el.currentSrc || null,
  };
}

function attachMediaListeners(el) {
  // Clean up previous listeners
  if (abortController) abortController.abort();
  abortController = new AbortController();
  const { signal } = abortController;

  el.addEventListener('play', onMediaEvent, { signal });
  el.addEventListener('pause', onMediaEvent, { signal });
  el.addEventListener('ended', onMediaEvent, { signal });
  el.addEventListener('timeupdate', onTimeUpdate, { signal });
  el.addEventListener('loadedmetadata', onMediaEvent, { signal });
  el.addEventListener('durationchange', onMediaEvent, { signal });
}

// ── Site-Specific DOM Detection (Layer 3) ──

function readSiteSpecific(domain) {
  const detector = getDetectorForDomain(domain);
  if (!detector || !detector.getMetadata) return null;
  try {
    const result = detector.getMetadata();
    return result || null;
  } catch {
    return null;
  }
}

// ── Title Parsing (Layer 4) ──

function readFromTitle(domain) {
  return parseTitleForSite(document.title, domain);
}

// ── Merge All Layers ──

function buildMediaState() {
  const domain = getCurrentDomain();
  const detector = getDetectorForDomain(domain);
  const siteName = detector?.siteName || domain;

  // Layer 1: Media Session
  const mediaSession = readMediaSession();

  // Layer 2: HTML5 Media Element
  const mediaEl = readMediaElement();

  // Layer 3: Site-specific DOM
  const siteSpecific = readSiteSpecific(domain);

  // Layer 4: Title parsing
  const titleParsed = readFromTitle(domain);

  // Determine playback state
  let playbackState = 'none';
  if (mediaEl) {
    if (mediaEl.ended) playbackState = 'ended';
    else if (mediaEl.paused) playbackState = 'paused';
    else playbackState = 'playing';
  }
  if (mediaSession && mediaSession.playbackState !== 'none') {
    playbackState = mediaSession.playbackState;
  }

  // Build merged metadata
  const title =
    mediaSession?.title || siteSpecific?.title || titleParsed?.title || null;
  const artist =
    mediaSession?.artist || siteSpecific?.artist || titleParsed?.artist || null;
  const artwork =
    (mediaSession?.artwork?.length ? mediaSession.artwork : null) ||
    (siteSpecific?.artwork?.length ? siteSpecific.artwork : null) ||
    null;

  // Skip states handled by site detectors (Shorts, Live, Ads)
  if (detector?.shouldSkip && detector.shouldSkip()) {
    return null;
  }

  // Must have at least a title to report
  if (!title) return null;

  return {
    title,
    artist,
    album: mediaSession?.album || siteSpecific?.album || null,
    artwork,
    currentTime: mediaEl?.currentTime || 0,
    duration: mediaEl?.duration || 0,
    playbackState,
    url: window.location.href,
    siteName,
    siteIcon: detector?.siteIcon || '',
    timestamp: Date.now(),
  };
}

// ── Send to Background ──

function sendMediaUpdate(media) {
  // Debounce: clear pending timer
  if (sendTimer) clearTimeout(sendTimer);

  sendTimer = setTimeout(() => {
    chrome.runtime.sendMessage({
      type: MSG.MEDIA_UPDATE,
      data: media,
    }).catch(() => {
      // Background may be inactive — message will be lost, next event retries
    });
  }, MEDIA_SEND_DEBOUNCE_MS);
}

// ── Event Handlers ──

function onMediaEvent() {
  const state = buildMediaState();
  currentMedia = state;
  sendMediaUpdate(state);
}

function onTimeUpdate() {
  // Only send time updates if we already have active media
  if (!currentMedia) return;
  // Update currentTime on existing state
  const el = readMediaElement();
  if (el && currentMedia) {
    currentMedia.currentTime = el.currentTime;
    currentMedia.duration = el.duration;
    sendMediaUpdate(currentMedia);
  }
}

// ── Main-World Message Handler ──

function onPageMessage(event) {
  // Only accept messages from our own injected script
  if (event.source !== window) return;
  if (event.data?.source !== 'mc-page') return;

  switch (event.data.type) {
    case 'NAVIGATE':
      // SPA navigation detected — re-run full detection
      onMediaEvent();
      break;

    case 'MEDIA_SESSION_UPDATE':
      // Hint: Media Session may have changed — re-read in isolated world
      // DO NOT trust the payload — re-read navigator.mediaSession.metadata ourselves
      onMediaEvent();
      break;
  }
}

// ── Watch for Media Elements ──

function watchForMedia() {
  // Check if media element already exists
  const existing = findMediaElement();
  if (existing) {
    mediaElement = existing;
    attachMediaListeners(existing);
    onMediaEvent();
  }

  // Watch for new media elements
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'VIDEO' || node.tagName === 'AUDIO') {
          mediaElement = node;
          attachMediaListeners(node);
          onMediaEvent();
        }
        // Also check descendants
        if (node.querySelectorAll) {
          const videos = node.querySelectorAll('video, audio');
          if (videos.length > 0) {
            mediaElement = videos[0];
            attachMediaListeners(videos[0]);
            onMediaEvent();
          }
        }
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

// ── Inject page-world.js into Main World ──

function injectPageWorld() {
  try {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('content/page-world.js');
    script.onload = () => script.remove();
    script.onerror = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  } catch {
    // Injection failed — SPA nav detection and Media Session patch won't work,
    // but HTML5 element + DOM detection still function
  }
}

// ── Initialization ──

async function init() {
  // Check if this site is enabled
  const settings = await getSettings();
  const domain = getCurrentDomain();

  let siteId = null;
  if (domain.includes(SITES.SOUNDCLOUD.domain)) siteId = SITES.SOUNDCLOUD.id;
  else if (domain.includes(SITES.YOUTUBE.domain)) siteId = SITES.YOUTUBE.id;

  if (!siteId || !settings.enabledSites[siteId]) {
    return; // Site disabled — do nothing
  }

  // Listen for main-world messages
  window.addEventListener('message', onPageMessage);

  // Inject main-world script for SPA nav + Media Session interception
  injectPageWorld();

  // Start watching for media elements
  watchForMedia();

  // Initial detection (in case media is already playing)
  onMediaEvent();
}

// ── Utility ──

function sanitizeString(str) {
  if (!str || typeof str !== 'string') return null;
  return str.trim().slice(0, 500); // Cap length
}

// ── Exports for site modules ──
export { currentMedia, buildMediaState, sendMediaUpdate };

// ── Start ──
init();
