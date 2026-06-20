/**
 * document.title → metadata parsing utilities.
 * Last-resort fallback when Media Session API and DOM selectors don't provide enough info.
 */

import { SITES } from './constants.js';

/**
 * Parse a SoundCloud title like "Artist - Track Title | SoundCloud"
 * or "Track Title by Artist | SoundCloud"
 */
function parseSoundCloudTitle(title) {
  // Remove trailing " | SoundCloud"
  const cleaned = title.replace(/\s*\|\s*SoundCloud\s*$/, '').trim();

  // Try "Artist - Title" format
  const dashIdx = cleaned.indexOf(' - ');
  if (dashIdx > 0) {
    return {
      artist: cleaned.slice(0, dashIdx).trim(),
      title: cleaned.slice(dashIdx + 3).trim(),
    };
  }

  // Try "Title by Artist" format
  const byIdx = cleaned.lastIndexOf(' by ');
  if (byIdx > 0) {
    return {
      title: cleaned.slice(0, byIdx).trim(),
      artist: cleaned.slice(byIdx + 4).trim(),
    };
  }

  // Fallback: entire string as title
  return { title: cleaned, artist: null };
}

/**
 * Parse a YouTube title like "Video Title - YouTube"
 */
function parseYouTubeTitle(title) {
  const cleaned = title.replace(/\s*-\s*YouTube\s*$/, '').trim();
  return { title: cleaned, artist: null };
}

/**
 * Parse document.title for a given domain.
 * Returns { title, artist } or null if unparseable.
 */
export function parseTitleForSite(title, domain) {
  if (!title || typeof title !== 'string') return null;

  if (domain.includes(SITES.SOUNDCLOUD.domain)) {
    return parseSoundCloudTitle(title);
  }
  if (domain.includes(SITES.YOUTUBE.domain)) {
    return parseYouTubeTitle(title);
  }

  return null;
}

/**
 * Extract a YouTube video ID from a URL.
 */
export function extractYouTubeVideoId(url) {
  try {
    const u = new URL(url);
    // Standard watch URL: ?v=VIDEOID
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    // Short URL: youtu.be/VIDEOID
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.slice(1);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    // Embed URL: /embed/VIDEOID
    const embedMatch = u.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];
  } catch {
    // Invalid URL
  }
  return null;
}

/**
 * Build a YouTube thumbnail URL from a video ID.
 */
export function getYouTubeThumbnail(videoId) {
  if (!videoId) return null;
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
