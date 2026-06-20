/**
 * Background service worker (ES module).
 * Manages multi-tab media state, handles messages, controls optional Discord bridge.
 */

import { MSG, STORAGE, SITES } from '../lib/constants.js';
import {
  getRuntimeState,
  setRuntimeState,
  logError,
  getSettings,
} from '../lib/storage.js';

// ── State ──
const tabStates = new Map(); // tabId → { tabId, media, lastUpdate }
let activeTabId = null;

// ── Discord Status ──
const DISCORD_STATUS = {
  DISABLED: 'disabled',
  NOT_INSTALLED: 'not_installed',
  DISCORD_CLOSED: 'discord_closed',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
};

// ── Priority: playing > paused > stopped > none ──
const PRIORITY = { playing: 3, paused: 2, ended: 1, stopped: 1, none: 0 };

function getPriority(state) {
  return PRIORITY[state] ?? 0;
}

// ── Tab State Management ──

function findBestTab() {
  let best = null;
  for (const state of tabStates.values()) {
    if (!state.media) continue;
    if (!best) {
      best = state;
      continue;
    }
    const pCurrent = getPriority(state.media.playbackState);
    const pBest = getPriority(best.media.playbackState);
    if (pCurrent > pBest) {
      best = state;
    } else if (pCurrent === pBest && state.lastUpdate > best.lastUpdate) {
      best = state;
    }
  }
  return best;
}

async function updateActiveState() {
  const best = findBestTab();
  const newActiveTabId = best?.tabId || null;
  const newActiveMedia = best?.media || null;

  if (newActiveTabId !== activeTabId) {
    activeTabId = newActiveTabId;
  }

  // Debounced write to chrome.storage.local
  queueStorageWrite({
    activeMedia: newActiveMedia,
    activeTabId: newActiveTabId,
  });
}

let storageTimer = null;
let pendingStorage = null;

function queueStorageWrite(partial) {
  pendingStorage = { ...pendingStorage, ...partial };
  if (storageTimer) clearTimeout(storageTimer);
  storageTimer = setTimeout(async () => {
    if (pendingStorage) {
      await setRuntimeState(pendingStorage);
      pendingStorage = null;
    }
    storageTimer = null;
  }, 2000);
}

// ── Message Handling ──

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  switch (msg.type) {
    case MSG.MEDIA_UPDATE: {
      if (tabId) {
        handleMediaUpdate(tabId, msg.data, sender.tab);
      }
      sendResponse({ ok: true });
      return false;
    }

    case MSG.CONTROL: {
      handleControl(msg.action)
        .then(sendResponse)
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true; // async response
    }

    default:
      sendResponse({ ok: false, error: 'unknown_message_type' });
      return false;
  }
});

async function handleMediaUpdate(tabId, data, tab) {
  try {
    const existing = tabStates.get(tabId) || { tabId };

    // Check site enablement
    const settings = await getSettings();
    const domain = new URL(tab.url).hostname.replace(/^www\./, '');
    let siteId = null;
    if (domain.includes(SITES.SOUNDCLOUD.domain)) siteId = SITES.SOUNDCLOUD.id;
    else if (domain.includes(SITES.YOUTUBE.domain)) siteId = SITES.YOUTUBE.id;

    if (siteId && !settings.enabledSites[siteId]) {
      // Site disabled — clear this tab's state
      tabStates.delete(tabId);
      updateActiveState();
      return;
    }

    if (!data) {
      // Media stopped
      tabStates.delete(tabId);
    } else {
      tabStates.set(tabId, {
        ...existing,
        tabId,
        media: data,
        url: tab.url,
        lastUpdate: Date.now(),
      });
    }

    updateActiveState();
  } catch (err) {
    logError('media_update_error', err.message);
  }
}

async function handleControl(action) {
  if (!activeTabId) return { ok: false, error: 'no_active_tab' };

  try {
    await chrome.tabs.get(activeTabId);
  } catch {
    return { ok: false, error: 'tab_closed' };
  }

  try {
    const response = await chrome.tabs.sendMessage(activeTabId, {
      type: MSG.CONTROL,
      action,
    });
    return response || { ok: true };
  } catch (err) {
    return { ok: false, error: 'content_script_not_responding' };
  }
}

// ── Tab Lifecycle ──

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStates.delete(tabId);
  if (activeTabId === tabId) {
    activeTabId = null;
  }
  updateActiveState();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  // Clear state for discarded tabs
  if (changeInfo.discarded) {
    tabStates.delete(tabId);
    updateActiveState();
  }

  // Clear state for tabs that navigated away from media sites
  if (changeInfo.url) {
    const url = changeInfo.url;
    const isMediaSite =
      url.includes(SITES.SOUNDCLOUD.domain) ||
      url.includes(SITES.YOUTUBE.domain);
    if (!isMediaSite) {
      tabStates.delete(tabId);
      updateActiveState();
    }
  }
});

// ── First Run + Extension Update ──

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.runtime.setUninstallURL(''); // No survey
    chrome.tabs.create({
      url: chrome.runtime.getURL('options/welcome.html'),
    });
    return;
  }

  if (details.reason === 'update') {
    // Re-inject content scripts into existing tabs
    try {
      const tabs = await chrome.tabs.query({
        url: [
          'https://*.soundcloud.com/*',
          'https://*.youtube.com/*',
        ],
      });

      for (const tab of tabs) {
        if (!tab.url) continue;
        const file = tab.url.includes('soundcloud.com')
          ? 'content/soundcloud.bundle.js'
          : 'content/youtube.bundle.js';

        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: [file],
          });
        } catch {
          // Tab not injectable — skip
        }
      }
    } catch (err) {
      logError('update_reinject_error', err.message);
    }
  }
});

// ── State Recovery on SW Start ──

async function recoverState() {
  try {
    const stored = await chrome.storage.local.get([
      STORAGE.ACTIVE_MEDIA,
      STORAGE.ACTIVE_TAB_ID,
    ]);

    if (stored[STORAGE.ACTIVE_TAB_ID]) {
      try {
        await chrome.tabs.get(stored[STORAGE.ACTIVE_TAB_ID]);
        activeTabId = stored[STORAGE.ACTIVE_TAB_ID];
        if (stored[STORAGE.ACTIVE_MEDIA]) {
          tabStates.set(activeTabId, {
            tabId: activeTabId,
            media: stored[STORAGE.ACTIVE_MEDIA],
            lastUpdate: Date.now(),
          });
        }
      } catch {
        // Tab no longer exists
        activeTabId = null;
      }
    }
  } catch (err) {
    logError('state_recovery_error', err.message);
  }
}

// ── Save State Before Suspend ──

chrome.runtime.onSuspend.addListener(async () => {
  // Force immediate storage write
  if (storageTimer) {
    clearTimeout(storageTimer);
    storageTimer = null;
  }
  if (pendingStorage) {
    await setRuntimeState(pendingStorage);
    pendingStorage = null;
  }
  await setRuntimeState({
    activeTabId,
    activeMedia: tabStates.get(activeTabId)?.media || null,
  });
});

// ── Alarm for Discord Reconnect (v1.1) ──
// Currently just a no-op since Discord is disabled in v1.0

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'discord-ping') {
    // v1.1: ping bridge to check connection health
  }
});

// ── Initialize ──
recoverState();
