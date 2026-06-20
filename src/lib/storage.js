/**
 * Validated, versioned storage layer.
 * - chrome.storage.sync: user settings only (user-initiated writes)
 * - chrome.storage.local: runtime state (debounced writes)
 */

import { DEFAULTS, KNOWN_SITE_IDS, STORAGE, ERROR_LOG_MAX } from './constants.js';

// ── Validation ──

function validateSettings(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULTS };

  const enabledSites = {};
  for (const id of KNOWN_SITE_IDS) {
    enabledSites[id] = Boolean(raw.enabledSites?.[id] ?? DEFAULTS.enabledSites[id]);
  }

  return {
    schemaVersion: DEFAULTS.schemaVersion,
    enabledSites,
    youtubeSkipShorts: Boolean(raw.youtubeSkipShorts ?? DEFAULTS.youtubeSkipShorts),
    youtubeSkipLive: Boolean(raw.youtubeSkipLive ?? DEFAULTS.youtubeSkipLive),
    discordEnabled: Boolean(raw.discordEnabled ?? DEFAULTS.discordEnabled),
    discordClientId: typeof raw.discordClientId === 'string' ? raw.discordClientId : DEFAULTS.discordClientId,
    privacy: {
      incognitoTracking: Boolean(
        raw.privacy?.incognitoTracking ?? DEFAULTS.privacy.incognitoTracking
      ),
    },
  };
}

// ── Sync Storage (Settings) ──

export async function getSettings() {
  const stored = await chrome.storage.sync.get([STORAGE.SETTINGS]);
  return validateSettings(stored[STORAGE.SETTINGS]);
}

export async function saveSettings(settings) {
  const validated = validateSettings(settings);
  await chrome.storage.sync.set({ [STORAGE.SETTINGS]: validated });
  return validated;
}

export async function updateSetting(key, value) {
  const settings = await getSettings();
  if (key in settings) {
    settings[key] = value;
  } else if (key.startsWith('enabledSites.')) {
    const siteId = key.split('.')[1];
    if (KNOWN_SITE_IDS.includes(siteId)) {
      settings.enabledSites[siteId] = value;
    }
  } else if (key.startsWith('privacy.')) {
    const subKey = key.split('.')[1];
    settings.privacy[subKey] = value;
  } else if (key === 'discordEnabled') {
    settings.discordEnabled = value;
  } else if (key === 'discordClientId') {
    settings.discordClientId = value;
  }
  await saveSettings(settings);
  return settings;
}

// ── Local Storage (Runtime State) ──

export async function getRuntimeState() {
  const stored = await chrome.storage.local.get([
    STORAGE.ACTIVE_MEDIA,
    STORAGE.ACTIVE_TAB_ID,
    STORAGE.DISCORD_STATUS,
    STORAGE.ERROR_LOG,
    STORAGE.FIRST_RUN,
  ]);
  return {
    activeMedia: stored[STORAGE.ACTIVE_MEDIA] || null,
    activeTabId: stored[STORAGE.ACTIVE_TAB_ID] || null,
    discordStatus: stored[STORAGE.DISCORD_STATUS] || 'disabled',
    errorLog: Array.isArray(stored[STORAGE.ERROR_LOG]) ? stored[STORAGE.ERROR_LOG] : [],
    firstRun: stored[STORAGE.FIRST_RUN] !== false,
  };
}

export async function setRuntimeState(partial) {
  const toStore = {};
  if ('activeMedia' in partial) toStore[STORAGE.ACTIVE_MEDIA] = partial.activeMedia;
  if ('activeTabId' in partial) toStore[STORAGE.ACTIVE_TAB_ID] = partial.activeTabId;
  if ('discordStatus' in partial) toStore[STORAGE.DISCORD_STATUS] = partial.discordStatus;
  if ('firstRun' in partial) toStore[STORAGE.FIRST_RUN] = partial.firstRun;
  await chrome.storage.local.set(toStore);
}

// ── Error Log ──

export async function logError(type, message, site) {
  const state = await getRuntimeState();
  const log = [...state.errorLog];
  log.push({
    time: Date.now(),
    type: String(type || 'unknown'),
    message: String(message || ''),
    site: site ? String(site) : null,
  });
  // Cap entries
  const trimmed = log.slice(-ERROR_LOG_MAX);
  await chrome.storage.local.set({ [STORAGE.ERROR_LOG]: trimmed });
}

export async function clearErrorLog() {
  await chrome.storage.local.set({ [STORAGE.ERROR_LOG]: [] });
}

// ── Settings Change Listener ──

export function onSettingsChanged(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes[STORAGE.SETTINGS]) {
      callback(changes[STORAGE.SETTINGS].newValue);
    }
  });
}
