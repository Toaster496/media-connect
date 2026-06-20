/**
 * Discord bridge unit tests.
 * Tests protocol framing and state management without a real native host.
 * Uses jest-chrome Proxy for chrome.runtime.connectNative mock.
 */

import { chrome } from 'jest-chrome';
globalThis.chrome = chrome;

let postMessageCalls = [];
let connectNativeCalls = [];
let currentPort = null;

// Create a mock port that records calls
function createMockPort() {
  return {
    onMessage: { addListener: () => {}, removeListener: () => {} },
    onDisconnect: { addListener: () => {}, removeListener: () => {} },
    postMessage: (...args) => { postMessageCalls.push(args); },
    disconnect: () => {},
  };
}

// Override connectNative on the jest-chrome Proxy to return our mock port
// and record calls. The Proxy auto-wraps this in a mock function.
chrome.runtime.connectNative = ((...args) => {
  connectNativeCalls.push(args);
  currentPort = createMockPort();
  return currentPort;
});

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
    connectNativeCalls = [];
    postMessageCalls = [];
    currentPort = createMockPort();
    disconnect();
  });

  describe('connect', () => {
    test('creates native port and sends handshake', () => {
      connect();
      expect(connectNativeCalls.length).toBe(1);
      expect(connectNativeCalls[0][0]).toBe('com.mediaconnect.bridge');
      expect(postMessageCalls.length).toBeGreaterThan(0);
    });

    test('does not connect if already connected', () => {
      connect();
      const callCount = connectNativeCalls.length;
      connect();
      expect(connectNativeCalls.length).toBe(callCount);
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
  });

  describe('clearActivity', () => {
    test('does not throw when not connected', () => {
      expect(() => clearActivity()).not.toThrow();
    });
  });
});
