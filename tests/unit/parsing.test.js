import { parseTitleForSite, extractYouTubeVideoId, getYouTubeThumbnail } from '../../src/lib/parsing.js';

describe('parsing', () => {
  describe('parseTitleForSite', () => {
    test('parses SoundCloud "Artist - Title" format', () => {
      const result = parseTitleForSite('Tame Impala - The Less I Know The Better', 'soundcloud.com');
      expect(result).toEqual({ artist: 'Tame Impala', title: 'The Less I Know The Better' });
    });

    test('parses SoundCloud "Title by Artist" format', () => {
      const result = parseTitleForSite('Blinding Lights by The Weeknd', 'soundcloud.com');
      expect(result).toEqual({ artist: 'The Weeknd', title: 'Blinding Lights' });
    });

    test('parses SoundCloud with suffix', () => {
      const result = parseTitleForSite('ODESZA - A Moment Apart | SoundCloud', 'soundcloud.com');
      expect(result).toEqual({ artist: 'ODESZA', title: 'A Moment Apart' });
    });

    test('parses YouTube "Title - YouTube" format', () => {
      const result = parseTitleForSite('How to Build a Chrome Extension - YouTube', 'youtube.com');
      expect(result.title).toBe('How to Build a Chrome Extension');
      expect(result.artist).toBeNull();
    });

    test('returns null for unknown site', () => {
      const result = parseTitleForSite('Some Title', 'example.com');
      expect(result).toBeNull();
    });

    test('returns null for empty title', () => {
      const result = parseTitleForSite('', 'soundcloud.com');
      expect(result).toBeNull();
    });

    test('returns null for null title', () => {
      const result = parseTitleForSite(null, 'soundcloud.com');
      expect(result).toBeNull();
    });
  });

  describe('extractYouTubeVideoId', () => {
    test('extracts from standard URL', () => {
      expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    test('extracts from short URL', () => {
      expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    test('extracts from embed URL', () => {
      expect(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    test('returns null for invalid URL', () => {
      expect(extractYouTubeVideoId('https://www.youtube.com/')).toBeNull();
      expect(extractYouTubeVideoId('not-a-url')).toBeNull();
    });

    test('validates 11-char video ID', () => {
      expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=short')).toBeNull();
    });
  });

  describe('getYouTubeThumbnail', () => {
    test('returns hqdefault thumbnail URL', () => {
      const url = getYouTubeThumbnail('dQw4w9WgXcQ');
      expect(url).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    });

    test('returns null for empty video ID', () => {
      expect(getYouTubeThumbnail('')).toBeNull();
      expect(getYouTubeThumbnail(null)).toBeNull();
    });
  });
});
