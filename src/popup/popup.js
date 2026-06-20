/**
 * Popup script.
 * Reads state from chrome.storage.local, renders the now-playing card,
 * handles controls via message chain to background → content script.
 */

import { MSG } from '../lib/constants.js';
import { getSettings, updateSetting } from '../lib/storage.js';

// ── DOM References ──
const $ = (id) => document.getElementById(id);

const els = {
  title: $('title'),
  artist: $('artist'),
  artworkBg: $('artwork-bg'),
  artworkImg: $('artwork-img'),
  progress: $('progress'),
  timeCurrent: $('time-current'),
  timeTotal: $('time-total'),
  btnPrev: $('btn-prev'),
  btnPlay: $('btn-play'),
  btnNext: $('btn-next'),
  iconPlay: $('icon-play'),
  iconPause: $('icon-pause'),
  siteBadge: $('site-badge'),
  discordStatus: $('discord-status'),
  toggleSoundcloud: $('toggle-soundcloud'),
  toggleYoutube: $('toggle-youtube'),
  btnOptions: $('btn-options'),
};

// ── State ──
let currentMedia = null;

// ── Formatting ──

function formatTime(seconds) {
  if (!seconds || !isFinite(seconds) || seconds < 0) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ── Render ──

function render(media) {
  currentMedia = media;

  if (!media || !media.title) {
    // Nothing playing
    els.title.textContent = 'Nothing playing';
    els.artist.textContent = 'Open SoundCloud or YouTube to get started';
    els.artworkBg.style.backgroundImage = '';
    els.artworkImg.style.backgroundImage = '';
    els.progress.value = 0;
    els.progress.max = 100;
    els.timeCurrent.textContent = '--:--';
    els.timeTotal.textContent = '--:--';
    els.btnPrev.disabled = true;
    els.btnPlay.disabled = true;
    els.btnNext.disabled = true;
    els.iconPlay.classList.remove('hidden');
    els.iconPause.classList.add('hidden');
    els.siteBadge.classList.add('hidden');
    return;
  }

  // Track info
  els.title.textContent = media.title;
  els.artist.textContent = media.artist || '';

  // Artwork
  const artworkUrl = media.artwork?.[0]?.src || null;
  if (artworkUrl) {
    els.artworkBg.style.backgroundImage = `url(${artworkUrl})`;
    els.artworkImg.style.backgroundImage = `url(${artworkUrl})`;
  } else {
    els.artworkBg.style.backgroundImage = '';
    els.artworkImg.style.backgroundImage = '';
  }

  // Progress
  const duration = media.duration && isFinite(media.duration) ? media.duration : 0;
  els.progress.value = media.currentTime || 0;
  els.progress.max = duration || 100;
  els.timeCurrent.textContent = formatTime(media.currentTime);
  els.timeTotal.textContent = formatTime(duration);

  // Controls
  const hasMedia = media.playbackState !== 'none';
  els.btnPrev.disabled = !hasMedia;
  els.btnPlay.disabled = !hasMedia;
  els.btnNext.disabled = !hasMedia;

  // Play/Pause icon
  if (media.playbackState === 'playing') {
    els.iconPlay.classList.add('hidden');
    els.iconPause.classList.remove('hidden');
  } else {
    els.iconPlay.classList.remove('hidden');
    els.iconPause.classList.add('hidden');
  }

  // Site badge
  if (media.siteName) {
    els.siteBadge.textContent = `${media.siteIcon || ''} ${media.siteName}`;
    els.siteBadge.classList.remove('hidden');
  } else {
    els.siteBadge.classList.add('hidden');
  }
}

// ── Load State ──

async function loadState() {
  const state = await chrome.storage.local.get(['activeMedia']);
  render(state.activeMedia);
}

// ── Controls ──

async function sendControl(action) {
  try {
    await chrome.runtime.sendMessage({ type: MSG.CONTROL, action });
  } catch {
    // Background not responding
  }
}

els.btnPlay.addEventListener('click', () => {
  const action =
    currentMedia?.playbackState === 'playing'
      ? MSG.CTRL_PLAY_PAUSE
      : MSG.CTRL_PLAY_PAUSE;
  sendControl(action);
});

els.btnPrev.addEventListener('click', () => sendControl(MSG.CTRL_PREV));
els.btnNext.addEventListener('click', () => sendControl(MSG.CTRL_NEXT));

// ── Settings Toggles ──

async function loadSettings() {
  const settings = await getSettings();
  els.toggleSoundcloud.checked = settings.enabledSites.soundcloud;
  els.toggleYoutube.checked = settings.enabledSites.youtube;
}

els.toggleSoundcloud.addEventListener('change', async (e) => {
  await updateSetting('enabledSites.soundcloud', e.target.checked);
});

els.toggleYoutube.addEventListener('change', async (e) => {
  await updateSetting('enabledSites.youtube', e.target.checked);
});

// ── Options Link ──

els.btnOptions.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// ── Discord Status ──

function renderDiscordStatus(status) {
  const label = {
    connected: 'Discord: ✓',
    disconnected: 'Discord: ✗',
    disabled: 'Discord: —',
    not_installed: 'Discord: not installed',
    discord_closed: 'Discord: closed',
  };
  els.discordStatus.textContent = label[status] || 'Discord: —';
}

// ── Listen for State Changes ──

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.activeMedia) {
      render(changes.activeMedia.newValue);
    }
    if (changes.discordStatus) {
      renderDiscordStatus(changes.discordStatus.newValue);
    }
  }
});

// ── Init ──
loadState();
loadSettings();

// Load Discord status
chrome.storage.local.get(['discordStatus'], (result) => {
  renderDiscordStatus(result.discordStatus || 'disabled');
});
