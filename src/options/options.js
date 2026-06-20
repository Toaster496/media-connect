/**
 * Options page script.
 * Loads/saves settings, handles toggle changes, error log viewer, reset.
 */

import { getSettings, saveSettings, logError } from '../lib/storage.js';

// ── DOM References ──
const $ = (id) => document.getElementById(id);

const els = {
  toggleSoundcloud: $('toggle-soundcloud'),
  toggleYoutube: $('toggle-youtube'),
  toggleSkipShorts: $('toggle-skip-shorts'),
  toggleSkipLive: $('toggle-skip-live'),
  errorLog: $('error-log'),
  btnReset: $('btn-reset'),
  version: $('version'),
  linkPrivacy: $('link-privacy'),
};

// ── Load Settings ──

async function loadSettings() {
  const settings = await getSettings();

  els.toggleSoundcloud.checked = settings.enabledSites.soundcloud;
  els.toggleYoutube.checked = settings.enabledSites.youtube;
  els.toggleSkipShorts.checked = settings.youtubeSkipShorts;
  els.toggleSkipLive.checked = settings.youtubeSkipLive;
}

// ── Save Handlers ──

els.toggleSoundcloud.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.enabledSites.soundcloud = e.target.checked;
  await saveSettings(settings);
});

els.toggleYoutube.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.enabledSites.youtube = e.target.checked;
  await saveSettings(settings);
});

els.toggleSkipShorts.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.youtubeSkipShorts = e.target.checked;
  await saveSettings(settings);
});

els.toggleSkipLive.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.youtubeSkipLive = e.target.checked;
  await saveSettings(settings);
});

// ── Error Log ──

async function loadErrorLog() {
  try {
    const { errorLog } = await chrome.storage.local.get(['errorLog']);
    if (!errorLog || errorLog.length === 0) {
      els.errorLog.innerHTML = '<p class="option-hint">No errors logged.</p>';
      return;
    }

    const lines = errorLog.map((entry) => {
      const time = new Date(entry.timestamp).toLocaleString();
      return `[${time}] ${entry.code}: ${entry.message}`;
    });

    els.errorLog.textContent = lines.join('\n');
  } catch {
    els.errorLog.innerHTML = '<p class="option-hint">Unable to load error log.</p>';
  }
}

// ── Reset ──

els.btnReset.addEventListener('click', async () => {
  const confirmed = confirm(
    'Reset all MediaConnect settings to defaults?\n\nThis cannot be undone.'
  );
  if (!confirmed) return;

  try {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
    await loadSettings();
    els.errorLog.innerHTML = '<p class="option-hint">Settings reset. No errors logged.</p>';
    alert('Settings have been reset to defaults.');
  } catch (err) {
    alert('Failed to reset settings: ' + err.message);
  }
});

// ── Version ──

els.version.textContent = `v${chrome.runtime.getManifest().version}`;

// ── Privacy Link ──

els.linkPrivacy.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({
    url: chrome.runtime.getURL('options/privacy.html'),
  });
});

// ── Init ──
loadSettings();
loadErrorLog();
