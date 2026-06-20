/**
 * Options page script.
 * Loads/saves settings, handles toggle changes, error log viewer, reset.
 * Manages Discord Rich Presence configuration.
 */

import { getSettings, saveSettings, logError } from '../lib/storage.js';

// ── DOM References ──
const $ = (id) => document.getElementById(id);

const els = {
  toggleSoundcloud: $('toggle-soundcloud'),
  toggleYoutube: $('toggle-youtube'),
  toggleSkipShorts: $('toggle-skip-shorts'),
  toggleSkipLive: $('toggle-skip-live'),
  toggleDiscord: $('toggle-discord'),
  discordClientId: $('discord-client-id'),
  discordStatusText: $('discord-status-text'),
  btnDiscordTest: $('btn-discord-test'),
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

  // Discord
  els.toggleDiscord.checked = settings.discordEnabled || false;
  els.discordClientId.value = settings.discordClientId || '';
  updateDiscordStatus(settings.discordEnabled, settings.discordClientId);
}

function updateDiscordStatus(enabled, clientId) {
  if (!enabled) {
    els.discordStatusText.textContent = 'Disabled';
  } else if (!clientId || clientId === 'YOUR_DISCORD_APP_CLIENT_ID') {
    els.discordStatusText.textContent = 'Enter a Client ID to enable';
  } else {
    els.discordStatusText.textContent = 'Configured — will connect when Discord is running';
  }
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

// ── Discord Handlers ──

els.toggleDiscord.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.discordEnabled = e.target.checked;
  await saveSettings(settings);
  updateDiscordStatus(settings.discordEnabled, settings.discordClientId);
});

els.discordClientId.addEventListener('change', async (e) => {
  const settings = await getSettings();
  settings.discordClientId = e.target.value.trim();
  await saveSettings(settings);
  updateDiscordStatus(settings.discordEnabled, settings.discordClientId);
});

els.btnDiscordTest.addEventListener('click', async () => {
  const clientId = els.discordClientId.value.trim();
  if (!clientId) {
    alert('Enter a Discord Client ID first.');
    return;
  }
  els.discordStatusText.textContent = 'Testing...';
  // Send a test message to the background to attempt a Discord connection
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'DISCORD_TEST',
      clientId,
    });
    if (response?.ok) {
      els.discordStatusText.textContent = 'Connected!';
    } else {
      els.discordStatusText.textContent = response?.error || 'Connection failed — is Discord running?';
    }
  } catch {
    els.discordStatusText.textContent = 'Extension not responding — try reloading';
  }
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
