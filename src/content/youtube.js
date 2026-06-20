/**
 * YouTube-specific metadata extractor and playback controls.
 * Handles long-form videos only — skips Shorts, Live, and Ads.
 */

import { SITES } from '../lib/constants.js';
import {
  extractYouTubeVideoId,
  getYouTubeThumbnail,
} from '../lib/parsing.js';
import { getSettings } from '../lib/storage.js';
import { registerSiteDetector } from './content.js';

const SITE_ID = SITES.YOUTUBE.id;

// ── Skip Detection ──

function isShorts() {
  try {
    // URL path check
    if (location.pathname.startsWith('/shorts/')) return true;

    // DOM check
    if (document.querySelector('ytd-reel-video-renderer[is-active]')) return true;
    if (document.querySelector('ytd-reel-video-renderer')) {
      // Additional: check if the active video is a Shorts renderer
      const active = document.querySelector(
        'ytd-reel-video-renderer[active], ytd-reel-video-renderer[is-active]'
      );
      if (active) return true;
    }

    // URL parameter check (A/B tests)
    if (new URLSearchParams(location.search).get('shorts')) return true;

    return false;
  } catch {
    return false;
  }
}

function isLive() {
  try {
    // Video element duration is Infinity for live streams
    const video = document.querySelector('video');
    if (video && video.duration && !isFinite(video.duration)) return true;

    // DOM badge checks
    const badges = document.querySelectorAll(
      '[class*="live-badge"], [class*="ytp-live-badge"], ytd-badge-supported-renderer'
    );
    for (const badge of badges) {
      if (/live|en vivo|en direct|ライブ/i.test(badge.textContent || '')) return true;
    }

    // Duration text element
    const durationEl = document.querySelector(
      '.ytp-time-duration, [class*="time-duration"]'
    );
    if (durationEl && /live|en vivo|en direct|ライブ/i.test(durationEl.textContent || ''))
      return true;

    // Live chat presence
    if (document.querySelector('ytd-live-chat-frame, #chat, yt-live-chat-app'))
      return true;

    return false;
  } catch {
    return false;
  }
}

function isAdPlaying() {
  try {
    // Ad overlay
    if (document.querySelector('.ytp-ad-player-overlay, [class*="ad-showing"]'))
      return true;

    // Ad badge
    const adBadge = document.querySelector(
      '.ytp-ad-preview-container, [class*="ad-preview"]'
    );
    if (adBadge) return true;

    // Skip ad button visible
    if (
      document.querySelector(
        '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button'
      )
    )
      return true;

    // Title containing ad indicator
    if (/\u2022\s*[Aa]d\s*\u2022/.test(document.title)) return true;

    return false;
  } catch {
    return false;
  }
}

// ── Combined Skip Check ──

async function shouldSkip() {
  // Always skip Shorts, Live, and Ads
  if (isAdPlaying()) return 'ad';
  if (isLive()) return 'live';

  // Check settings for Shorts skip
  const settings = await getSettings();
  if (settings.youtubeSkipShorts && isShorts()) return 'shorts';

  return null;
}

// ── Metadata Extraction ──

function getMetadata() {
  let title = null;
  let artist = null;
  let artwork = [];

  try {
    // Title: h1 in the watch metadata
    const titleEl = document.querySelector(
      'h1.ytd-watch-metadata yt-formatted-string, h1.title.ytd-watch-metadata, #title h1'
    );
    if (titleEl) {
      title = titleEl.textContent.trim() || null;
    }
  } catch {}

  try {
    // Artist/Channel name
    const channelEl = document.querySelector(
      'ytd-video-owner-renderer #channel-name a, #owner #channel-name, #upload-info #channel-name a, ytd-video-owner-renderer yt-formatted-string a'
    );
    if (channelEl) {
      artist = channelEl.textContent.trim() || null;
    }
  } catch {}

  try {
    // Artwork: use video thumbnail (YouTube doesn't have album art on video pages)
    const videoId = extractYouTubeVideoId(window.location.href);
    const thumbUrl = getYouTubeThumbnail(videoId);
    if (thumbUrl) {
      artwork = [{ src: thumbUrl, sizes: '480x360', type: 'image/jpeg' }];
    }
  } catch {}

  return { title, artist, artwork };
}

// ── Playback Controls ──

function playPause() {
  try {
    const video = document.querySelector('video');
    if (video) {
      if (video.paused) video.play();
      else video.pause();
      return;
    }
    // Fallback: click the play button
    const btn = document.querySelector(
      '.ytp-play-button, button[title*="Play"], button[title*="Pause"]'
    );
    if (btn) btn.click();
  } catch {}
}

function next() {
  try {
    const btn = document.querySelector(
      '.ytp-next-button, button[title*="Next"]'
    );
    if (btn) btn.click();
  } catch {}
}

function prev() {
  try {
    // YouTube doesn't have a native "previous" button for regular videos
    // Navigate back in history as fallback
    history.back();
  } catch {}
}

// ── Async Skip Check Wrapper ──
// The content.js pipeline calls shouldSkip() synchronously,
// but our skip checks need settings (async). We cache the last known skip state.

let lastSkipResult = false;
let skipCheckPromise = null;

function scheduleSkipCheck() {
  skipCheckPromise = shouldSkip().then((result) => {
    lastSkipResult = result !== null;
    return result;
  });
}

// Run skip check on load and re-check periodically
scheduleSkipCheck();
setInterval(scheduleSkipCheck, 3000);

function cachedShouldSkip() {
  return lastSkipResult;
}

// ── Register ──
registerSiteDetector(SITES.YOUTUBE.domain, {
  siteName: 'YouTube',
  siteIcon: '▶️',
  getMetadata,
  shouldSkip: cachedShouldSkip,
  controls: { playPause, next, prev },
});
