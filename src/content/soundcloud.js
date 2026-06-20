/**
 * SoundCloud-specific metadata extractor and playback controls.
 */

import { SITES } from '../lib/constants.js';
import { registerSiteDetector } from './content.js';

const SITE_ID = SITES.SOUNDCLOUD.id;

// ── Ad Detection ──

function isAdPlaying() {
  try {
    // SoundCloud shows an ad indicator in the player controls
    const adIndicator = document.querySelector(
      '[class*="adIndicator"], [class*="AdIndicator"]'
    );
    if (adIndicator) return true;

    // Check if the badge text contains "Ad"
    const badge = document.querySelector('.playbackSoundBadge__titleLink');
    if (badge && /\bad\b/i.test(badge.textContent || '')) return true;

    return false;
  } catch {
    return false;
  }
}

// ── Metadata Extraction ──

function getMetadata() {
  let title = null;
  let artist = null;
  let artwork = [];

  try {
    // Title: the link in the playback badge
    const titleEl = document.querySelector(
      '.playbackSoundBadge__titleLink, [class*="playbackSoundBadge__title"]'
    );
    if (titleEl) {
      title = titleEl.getAttribute('title') || titleEl.textContent.trim() || null;
    }
  } catch {}

  try {
    // Artist: the light link below the title
    const artistEl = document.querySelector(
      '.playbackSoundBadge__lightLink, [class*="playbackSoundBadge__lightLink"]'
    );
    if (artistEl) {
      artist = artistEl.getAttribute('title') || artistEl.textContent.trim() || null;
    }
  } catch {}

  try {
    // Artwork: find the largest artwork image
    const imgEl = document.querySelector(
      '.playbackSoundBadge__avatar .image__thumb, [class*="playbackSoundBadge__avatar"] img, .sc-artwork'
    );
    if (imgEl) {
      let src =
        imgEl.getAttribute('src') ||
        imgEl.style.backgroundImage?.match(/url\(["']?(.+?)["']?\)/)?.[1] ||
        null;
      if (src) {
        // Upgrade thumbnail size: replace "large" with "t500x500"
        src = src.replace(/\/large\//, '/t500x500/');
        src = src.replace(/=large/, '=t500x500');
        artwork = [{ src, sizes: '500x500', type: 'image/jpeg' }];
      }
    }
  } catch {}

  return { title, artist, artwork };
}

// ── Playback Controls ──

function playPause() {
  try {
    const btn = document.querySelector(
      '.playControl, [class*="playControl"], button[title*="Play"], button[title*="Pause"]'
    );
    if (btn) btn.click();
  } catch {}
}

function next() {
  try {
    const btn = document.querySelector(
      '.skipControl__next, [class*="skipControl__next"]'
    );
    if (btn) btn.click();
  } catch {}
}

function prev() {
  try {
    const btn = document.querySelector(
      '.skipControl__previous, [class*="skipControl__previous"]'
    );
    if (btn) btn.click();
  } catch {}
}

// ── Register ──
registerSiteDetector(SITES.SOUNDCLOUD.domain, {
  siteName: 'SoundCloud',
  siteIcon: '🎵',
  getMetadata,
  shouldSkip: isAdPlaying,
  controls: { playPause, next, prev },
});
