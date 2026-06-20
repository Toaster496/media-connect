/**
 * Integration test: popup UI rendering.
 * Loads popup.html in JSDOM and verifies state-driven rendering.
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { chrome } from 'jest-chrome';

// Use process.cwd() instead of __dirname to avoid Windows path doubling
const SRC_POPUP = join(process.cwd(), 'src', 'popup', 'popup.html');

describe('popup UI', () => {
  beforeEach(() => {
    const html = readFileSync(SRC_POPUP, 'utf-8');
    document.documentElement.innerHTML = html;

    // Mock chrome.storage.local
    chrome.storage.local.get.mockImplementation(() => {
      return Promise.resolve({ activeMedia: null });
    });
    chrome.storage.onChanged = {
      addListener: () => {},
    };
  });

  test('popup HTML has required elements', () => {
    expect(document.getElementById('title')).not.toBeNull();
    expect(document.getElementById('artist')).not.toBeNull();
    expect(document.getElementById('progress')).not.toBeNull();
    expect(document.getElementById('btn-prev')).not.toBeNull();
    expect(document.getElementById('btn-play')).not.toBeNull();
    expect(document.getElementById('btn-next')).not.toBeNull();
    expect(document.getElementById('icon-play')).not.toBeNull();
    expect(document.getElementById('icon-pause')).not.toBeNull();
    expect(document.getElementById('site-badge')).not.toBeNull();
    expect(document.getElementById('toggle-soundcloud')).not.toBeNull();
    expect(document.getElementById('toggle-youtube')).not.toBeNull();
  });

  test('controls are disabled when nothing is playing', () => {
    const btnPrev = document.getElementById('btn-prev');
    const btnPlay = document.getElementById('btn-play');
    const btnNext = document.getElementById('btn-next');
    expect(btnPrev.disabled).toBe(true);
    expect(btnPlay.disabled).toBe(true);
    expect(btnNext.disabled).toBe(true);
  });

  test('default state shows "Nothing playing"', () => {
    const title = document.getElementById('title');
    const artist = document.getElementById('artist');
    expect(title.textContent).toBe('Nothing playing');
    expect(artist.textContent).toContain('Open SoundCloud or YouTube');
  });

  test('play icon shown by default, pause icon hidden', () => {
    const iconPlay = document.getElementById('icon-play');
    const iconPause = document.getElementById('icon-pause');
    expect(iconPlay.classList.contains('hidden')).toBe(false);
    expect(iconPause.classList.contains('hidden')).toBe(true);
  });

  test('site badge is hidden when no media', () => {
    const badge = document.getElementById('site-badge');
    expect(badge.classList.contains('hidden')).toBe(true);
  });

  test('settings toggles exist and are checkboxes', () => {
    const sc = document.getElementById('toggle-soundcloud');
    const yt = document.getElementById('toggle-youtube');
    expect(sc.type).toBe('checkbox');
    expect(yt.type).toBe('checkbox');
  });
});
