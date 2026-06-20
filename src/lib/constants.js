/**
 * Shared constants for MediaConnect.
 * Imported by content scripts (via esbuild bundle) and background script (via ES module).
 */

// ── Supported Sites ──
export const SITES = {
  SOUNDCLOUD: {
    id: 'soundcloud',
    name: 'SoundCloud',
    domain: 'soundcloud.com',
    color: '#ff5500',
    icon: '🎵',
    matchPatterns: ['https://*.soundcloud.com/*'],
  },
  YOUTUBE: {
    id: 'youtube',
    name: 'YouTube',
    domain: 'youtube.com',
    color: '#ff0000',
    icon: '▶️',
    matchPatterns: ['https://*.youtube.com/*'],
    excludePatterns: ['https://music.youtube.com/*'],
  },
};

export const KNOWN_SITE_IDS = Object.values(SITES).map((s) => s.id);

// ── Message Types (content ↔ background ↔ popup) ──
export const MSG = {
  // Content → Background
  MEDIA_UPDATE: 'MEDIA_UPDATE',

  // Background → Popup (via chrome.storage.local change)
  // Popup reads from chrome.storage.local directly

  // Popup → Background → Content
  CONTROL: 'CONTROL',

  // Control actions
  CTRL_PLAY_PAUSE: 'playPause',
  CTRL_NEXT: 'next',
  CTRL_PREV: 'prev',

  // Background internal
  STATE_CHANGED: 'STATE_CHANGED',
};

// ── Default Settings ──
export const DEFAULTS = {
  schemaVersion: 1,
  enabledSites: {
    soundcloud: true,
    youtube: true,
  },
  youtubeSkipShorts: true,
  youtubeSkipLive: true,
  discordEnabled: false,
  discordClientId: '',
  privacy: {
    incognitoTracking: false,
  },
};

// ── Storage Keys ──
export const STORAGE = {
  // chrome.storage.sync (user settings, rare writes)
  SETTINGS: 'settings',

  // chrome.storage.local (runtime state, debounced writes)
  ACTIVE_MEDIA: 'activeMedia',
  ACTIVE_TAB_ID: 'activeTabId',
  DISCORD_STATUS: 'discordStatus',
  ERROR_LOG: 'errorLog',
  FIRST_RUN: 'firstRun',
};

// ── Discord Rich Presence ──
// To enable: register a Discord application at https://discord.com/developers/applications
// and paste the Client ID below. The app name and artwork will appear in Discord.
export const DISCORD = {
  CLIENT_ID: 'YOUR_DISCORD_APP_CLIENT_ID', // ← replace with your app's Client ID
  // Discord IPC ports: 6463-6472 (tried in order)
  IPC_PORT: 6463,
  // Activity type: 0=Playing, 1=Streaming, 2=Listening, 3=Watching, 4=Competing, 5=Custom
  ACTIVITY_TYPE_LISTENING: 2,
  ACTIVITY_TYPE_WATCHING: 3,
};

// ── Timing ──
export const MEDIA_SEND_DEBOUNCE_MS = 500;
export const STORAGE_WRITE_DEBOUNCE_MS = 2000;
export const ERROR_LOG_MAX = 50;
