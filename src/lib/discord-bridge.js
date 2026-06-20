/**
 * Discord Rich Presence bridge (v1.1 scaffold).
 *
 * Communicates with a native messaging host (com.mediaconnect.bridge)
 * via Chrome's Native Messaging protocol. The host is a small local
 * executable that connects to Discord via IPC.
 *
 * Wire protocol (v1):
 *   Chrome's Native Messaging handles framing automatically.
 *   → Extension sends:  port.postMessage({ type, ... })
 *   ← Bridge sends:    port.onMessage receives { type, ok?, error?, ... }
 *
 * This module is NOT used in v1.0 — it awaits the native host install.
 */

import { DISCORD } from './constants.js';
import { logError } from './storage.js';

// ── Message Types (v1 protocol) ──
const MSG_HANDSHAKE = 'handshake';
const MSG_SET_ACTIVITY = 'setActivity';
const MSG_CLEAR_ACTIVITY = 'clearActivity';
const MSG_PING = 'ping';
const MSG_PONG = 'pong';

// ── Connection State ──
let port = null;
let connected = false;
let shouldConnect = false;
let pending = []; // messages queued before handshake completes
let msgId = 0;
const callbacks = new Map(); // msgId → resolve

// ── Public Status Getters ──
export function isConnected() {
  return connected;
}

export function wasEverConnected() {
  return shouldConnect; // user has opted in
}

// ── Connect ──

export function connect() {
  if (connected || port) return;
  shouldConnect = true;

  try {
    port = chrome.runtime.connectNative(DISCORD.BRIDGE_HOST);

    port.onMessage.addListener(handleMessage);
    port.onDisconnect.addListener(handleDisconnect);

    // Send handshake
    sendRaw({
      type: MSG_HANDSHAKE,
      version: DISCORD.PROTOCOL_VERSION,
      client: 'media-connect-extension',
    });
  } catch (err) {
    logError('discord_connect_error', err.message);
    handleDisconnect();
  }
}

// ── Disconnect ──

export function disconnect() {
  shouldConnect = false;
  connected = false;
  if (port) {
    try {
      port.disconnect();
    } catch {
      // ignore
    }
    port = null;
  }
  pending = [];
  callbacks.clear();
}

// ── Activity ──

export async function setActivity(activity) {
  if (!connected) return false;

  const msg = {
    type: MSG_SET_ACTIVITY,
    activity: {
      details: String(activity.details || '').slice(0, 128),
      state: String(activity.state || '').slice(0, 128),
      timestamps: activity.currentTime
        ? { start: Math.floor(Date.now() - activity.currentTime * 1000) }
        : undefined,
      assets: activity.artwork
        ? { large_image: String(activity.artwork).slice(0, 256) }
        : undefined,
    },
  };

  const result = await sendAndWait(msg);
  return result?.ok !== false;
}

export async function clearActivity() {
  if (!connected) return;
  sendRaw({ type: MSG_CLEAR_ACTIVITY });
}

// ── Send ──

function sendRaw(msg) {
  if (!port) return;
  try {
    port.postMessage(msg);
  } catch (err) {
    logError('discord_send_error', err.message);
  }
}

function sendAndWait(msg) {
  return new Promise((resolve) => {
    const id = ++msgId;
    callbacks.set(id, resolve);
    sendRaw({ ...msg, _id: id });
    // Timeout after 5s
    setTimeout(() => {
      if (callbacks.has(id)) {
        callbacks.delete(id);
        resolve({ ok: false, error: 'timeout' });
      }
    }, 5000);
  });
}

function handleMessage(raw) {
  try {
    const json = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!json || typeof json !== 'object') return;

    // Handshake response → connected
    if (json.type === MSG_HANDSHAKE) {
      if (json.ok) {
        connected = true;
        // Flush pending
        for (const msg of pending) {
          sendRaw(msg);
        }
        pending = [];
      } else {
        logError('discord_handshake_rejected', json.error || 'unknown');
        disconnect();
      }
      return;
    }

    // Response with _id → resolve callback
    if (json._id && callbacks.has(json._id)) {
      const resolve = callbacks.get(json._id);
      callbacks.delete(json._id);
      resolve(json);
    }

    // Heartbeat
    if (json.type === MSG_PING) {
      sendRaw({ type: MSG_PONG });
    }
  } catch (err) {
    logError('discord_message_error', err.message);
  }
}

function handleDisconnect() {
  const wasConnected = connected;
  connected = false;
  port = null;
  callbacks.clear();

  if (chrome.runtime.lastError) {
    logError('discord_disconnect', chrome.runtime.lastError.message);
  } else if (wasConnected) {
    logError('discord_disconnect', 'Bridge closed connection');
  }

  // Auto-reconnect if still wanted
  if (shouldConnect) {
    setTimeout(() => {
      if (shouldConnect && !port) {
        connect();
      }
    }, 5000);
  }
}

