import { MSG, SITES, DEFAULTS, STORAGE, DISCORD, KNOWN_SITE_IDS } from '../../src/lib/constants.js';

describe('constants', () => {
  test('SITES has SOUNDCLOUD and YOUTUBE', () => {
    expect(SITES.SOUNDCLOUD).toBeDefined();
    expect(SITES.YOUTUBE).toBeDefined();
    expect(SITES.SOUNDCLOUD.id).toBe('soundcloud');
    expect(SITES.YOUTUBE.id).toBe('youtube');
  });

  test('KNOWN_SITE_IDS matches SITES values', () => {
    expect(KNOWN_SITE_IDS).toContain('soundcloud');
    expect(KNOWN_SITE_IDS).toContain('youtube');
    expect(KNOWN_SITE_IDS).toHaveLength(2);
  });

  test('MSG types are unique strings', () => {
    const values = Object.values(MSG);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
    expect(MSG.MEDIA_UPDATE).toBe('MEDIA_UPDATE');
    expect(MSG.CONTROL).toBe('CONTROL');
    expect(MSG.CTRL_PLAY_PAUSE).toBe('playPause');
    expect(MSG.CTRL_NEXT).toBe('next');
    expect(MSG.CTRL_PREV).toBe('prev');
  });

  test('DEFAULTS has correct shape', () => {
    expect(DEFAULTS.schemaVersion).toBe(1);
    expect(DEFAULTS.enabledSites.soundcloud).toBe(true);
    expect(DEFAULTS.enabledSites.youtube).toBe(true);
    expect(DEFAULTS.youtubeSkipShorts).toBe(true);
    expect(DEFAULTS.youtubeSkipLive).toBe(true);
    expect(DEFAULTS.privacy.incognitoTracking).toBe(false);
  });

  test('STORAGE keys are strings', () => {
    expect(STORAGE.SETTINGS).toBe('settings');
    expect(STORAGE.ACTIVE_MEDIA).toBe('activeMedia');
    expect(STORAGE.ACTIVE_TAB_ID).toBe('activeTabId');
    expect(STORAGE.ERROR_LOG).toBe('errorLog');
  });

  test('DISCORD config', () => {
    expect(DISCORD.CLIENT_ID).toBe('YOUR_DISCORD_APP_CLIENT_ID');
    expect(DISCORD.IPC_PORT).toBe(6463);
    expect(DISCORD.ACTIVITY_TYPE_LISTENING).toBe(2);
    expect(DISCORD.ACTIVITY_TYPE_WATCHING).toBe(3);
  });

  test('site matchPatterns are valid', () => {
    expect(SITES.SOUNDCLOUD.matchPatterns).toContain('https://*.soundcloud.com/*');
    expect(SITES.YOUTUBE.matchPatterns).toContain('https://*.youtube.com/*');
    expect(SITES.YOUTUBE.excludePatterns).toContain('https://music.youtube.com/*');
  });

  test('site colors and icons defined', () => {
    expect(SITES.SOUNDCLOUD.color).toBe('#ff5500');
    expect(SITES.YOUTUBE.color).toBe('#ff0000');
    expect(SITES.SOUNDCLOUD.icon).toBeDefined();
    expect(SITES.YOUTUBE.icon).toBeDefined();
  });
});
