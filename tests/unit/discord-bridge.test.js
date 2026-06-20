/**
 * Discord bridge unit tests.
 * Tests WebSocket connection framing and state management.
 */

import { chrome } from 'jest-chrome';
globalThis.chrome = chrome;

// Mock WebSocket
let mockWsInstance = null;
let mockWsHandlers = {};

class MockWebSocket {
  constructor(url) {
    mockWsInstance = this;
    mockWsHandlers = {};
    this.readyState = 0; // CONNECTING
    this.url = url;
    // Simulate async open
    setTimeout(() => {
      this.readyState = 1; // OPEN
      if (mockWsHandlers.open) mockWsHandlers.open();
    }, 0);
  }
  set onopen(fn) { mockWsHandlers.open = fn; }
  set onmessage(fn) { mockWsHandlers.message = fn; }
  set onclose(fn) { mockWsHandlers.close = fn; }
  set onerror(fn) { mockWsHandlers.error = fn; }
  send(data) {
    // Record sent frames
    if (!globalThis.__discordSentFrames) globalThis.__discordSentFrames = [];
    globalThis.__discordSentFrames.push(data);
  }
  close() {
    this.readyState = 3; // CLOSED
    if (mockWsHandlers.close) mockWsHandlers.close();
  }
}

globalThis.WebSocket = MockWebSocket;
// Static constants (match real WebSocket)
globalThis.WebSocket.CONNECTING = 0;
globalThis.WebSocket.OPEN = 1;
globalThis.WebSocket.CLOSING = 2;
globalThis.WebSocket.CLOSED = 3;
globalThis.__discordSentFrames = [];

// Import after setting up mocks
const {
  connect,
  disconnect,
  isConnected,
  setActivity,
  clearActivity,
} = await import('../../src/lib/discord-bridge.js');

describe('discord-bridge', () => {
  beforeEach(() => {
    globalThis.__discordSentFrames = [];
    mockWsInstance = null;
    mockWsHandlers = {};
    disconnect();
  });

  describe('connect', () => {
    test('creates WebSocket to localhost:6463', () => {
      connect();
      expect(mockWsInstance).not.toBeNull();
      expect(mockWsInstance.url).toBe('ws://127.0.0.1:6463');
    });

    test('sends handshake on open', async () => {
      connect();
      // Wait for the simulated open event
      await new Promise((r) => setTimeout(r, 10));
      expect(globalThis.__discordSentFrames.length).toBeGreaterThan(0);
      const handshake = JSON.parse(globalThis.__discordSentFrames[0]);
      expect(handshake.v).toBe(1);
      expect(handshake.client_id).toBeDefined();
    });

    test('does not connect if already connected', () => {
      connect();
      const instance1 = mockWsInstance;
      connect();
      expect(mockWsInstance).toBe(instance1);
    });
  });

  describe('disconnect', () => {
    test('clears state', () => {
      connect();
      disconnect();
      expect(isConnected()).toBe(false);
    });

    test('is safe to call when not connected', () => {
      expect(() => disconnect()).not.toThrow();
    });
  });

  describe('setActivity', () => {
    test('returns false when not connected', async () => {
      const result = await setActivity({ details: 'Test' });
      expect(result).toBe(false);
    });

    test('sends SET_ACTIVITY frame when connected', async () => {
      connect();
      await new Promise((r) => setTimeout(r, 10));
      // Simulate Discord READY response
      if (mockWsHandlers.message) {
        mockWsHandlers.message({
          data: JSON.stringify({ op: 1, t: 'READY' }),
        });
      }
      globalThis.__discordSentFrames = [];
      await setActivity({
        details: 'Test Song',
        state: 'Test Artist',
        activityType: 2,
      });
      expect(globalThis.__discordSentFrames.length).toBeGreaterThan(0);
      const frame = JSON.parse(globalThis.__discordSentFrames[0]);
      expect(frame.cmd).toBe('SET_ACTIVITY');
      expect(frame.args.activity.details).toBe('Test Song');
    });
  });

  describe('clearActivity', () => {
    test('does not throw when not connected', () => {
      expect(() => clearActivity()).not.toThrow();
    });
  });
});
