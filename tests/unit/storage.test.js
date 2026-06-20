/**
 * Storage unit tests.
 * Uses jest-chrome for chrome.storage API mock.
 */

import { chrome } from 'jest-chrome';
import { getSettings, saveSettings, updateSetting } from '../../src/lib/storage.js';

// Source code uses bare `chrome` global (as in a real extension)
globalThis.chrome = chrome;

// ── Tests ──

describe('storage', () => {
  beforeEach(() => {
    chrome.storage.sync.get.mockReset();
    chrome.storage.sync.set.mockReset();
    chrome.storage.local.get.mockReset();
    chrome.storage.local.set.mockReset();
  });

  describe('getSettings', () => {
    test('returns defaults when storage is empty', async () => {
      chrome.storage.sync.get.mockImplementation((keys) => {
        const result = {};
        for (const key of keys) {
          result[key] = undefined;
        }
        return Promise.resolve(result);
      });
      const settings = await getSettings();
      expect(settings.enabledSites.soundcloud).toBe(true);
      expect(settings.enabledSites.youtube).toBe(true);
      expect(settings.youtubeSkipShorts).toBe(true);
      expect(settings.youtubeSkipLive).toBe(true);
      expect(settings.discordEnabled).toBe(false);
      expect(settings.discordClientId).toBe('');
    });

    test('loads stored settings', async () => {
      chrome.storage.sync.get.mockImplementation((keys) => {
        const result = {};
        for (const key of keys) {
          if (key === 'settings') {
            result[key] = {
              schemaVersion: 1,
              enabledSites: { soundcloud: false, youtube: true },
              youtubeSkipShorts: false,
              youtubeSkipLive: true,
              discordEnabled: true,
              discordClientId: '1234567890123456789',
              privacy: { incognitoTracking: false },
            };
          }
        }
        return Promise.resolve(result);
      });
      const settings = await getSettings();
      expect(settings.enabledSites.soundcloud).toBe(false);
      expect(settings.enabledSites.youtube).toBe(true);
      expect(settings.youtubeSkipShorts).toBe(false);
      expect(settings.discordEnabled).toBe(true);
      expect(settings.discordClientId).toBe('1234567890123456789');
    });

    test('rejects unknown site IDs', async () => {
      chrome.storage.sync.get.mockImplementation((keys) => {
        const result = {};
        for (const key of keys) {
          if (key === 'settings') {
            result[key] = {
              enabledSites: { soundcloud: true, youtube: true, unknownSite: true },
            };
          }
        }
        return Promise.resolve(result);
      });
      const settings = await getSettings();
      expect(settings.enabledSites.unknownSite).toBeUndefined();
      expect(settings.enabledSites.soundcloud).toBe(true);
    });

    test('handles corrupted storage gracefully', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({ settings: 'not-an-object' });
      });
      const settings = await getSettings();
      expect(settings.enabledSites.soundcloud).toBe(true);
    });
  });

  describe('saveSettings', () => {
    test('saves and returns validated settings', async () => {
      chrome.storage.sync.get.mockImplementation(() => Promise.resolve({}));
      const input = {
        enabledSites: { soundcloud: false, youtube: true },
        youtubeSkipShorts: true,
        youtubeSkipLive: false,
        privacy: { incognitoTracking: false },
      };
      const result = await saveSettings(input);
      expect(result.enabledSites.soundcloud).toBe(false);
      expect(result.youtubeSkipLive).toBe(false);
      expect(chrome.storage.sync.set).toHaveBeenCalled();
    });
  });

  describe('updateSetting', () => {
    test('updates enabledSites.soundcloud', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({
          settings: {
            enabledSites: { soundcloud: true, youtube: true },
            youtubeSkipShorts: true,
            youtubeSkipLive: true,
            privacy: { incognitoTracking: false },
          },
        });
      });
      const result = await updateSetting('enabledSites.soundcloud', false);
      expect(result.enabledSites.soundcloud).toBe(false);
      expect(result.enabledSites.youtube).toBe(true);
    });

    test('updates youtubeSkipShorts', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({
          settings: {
            enabledSites: { soundcloud: true, youtube: true },
            youtubeSkipShorts: true,
            youtubeSkipLive: true,
            privacy: { incognitoTracking: false },
          },
        });
      });
      const result = await updateSetting('youtubeSkipShorts', false);
      expect(result.youtubeSkipShorts).toBe(false);
    });

    test('ignores unknown keys', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({
          settings: {
            enabledSites: { soundcloud: true, youtube: true },
            youtubeSkipShorts: true,
            youtubeSkipLive: true,
            discordEnabled: false,
            discordClientId: '',
            privacy: { incognitoTracking: false },
          },
        });
      });
      const result = await updateSetting('unknownKey', 'value');
      expect(result.unknownKey).toBeUndefined();
    });

    test('updates discordEnabled', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({
          settings: {
            enabledSites: { soundcloud: true, youtube: true },
            youtubeSkipShorts: true,
            youtubeSkipLive: true,
            discordEnabled: false,
            discordClientId: '',
            privacy: { incognitoTracking: false },
          },
        });
      });
      const result = await updateSetting('discordEnabled', true);
      expect(result.discordEnabled).toBe(true);
    });

    test('updates discordClientId', async () => {
      chrome.storage.sync.get.mockImplementation(() => {
        return Promise.resolve({
          settings: {
            enabledSites: { soundcloud: true, youtube: true },
            youtubeSkipShorts: true,
            youtubeSkipLive: true,
            discordEnabled: false,
            discordClientId: '',
            privacy: { incognitoTracking: false },
          },
        });
      });
      const result = await updateSetting('discordClientId', '9876543210987654321');
      expect(result.discordClientId).toBe('9876543210987654321');
    });
  });
});
