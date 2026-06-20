/**
 * Discord Rich Presence bridge.
 *
 * Connects to Discord's local IPC socket (named pipe on Windows,
 * Unix socket on macOS/Linux) via a WebSocket relay page.
 *
 * Since Chrome extensions cannot open raw sockets or named pipes directly,
 * this module communicates with a small relay that the popup or background
 * can create using chrome.sockets or — more practically — via a native
 * messaging host.
 *
 * FOR PURE EXTENSION (no companion app):
 *   This module exposes the RPC protocol framing so that any future
 *   relay (WebSocket proxy, native host, etc.) can plug in without
 *   changing consumer code.
 *
 * Discord IPC protocol:
 *   - Frame format: [opcode: LE uint32][length: LE uint32][payload: UTF-8 JSON]
 *   - Opcodes: 0=handshake, 1=frame, 2=close, 3=ping, 4=pong
 *   - Client ID: registered Discord application
 *
 * This module is scaffolded and ready for connector implementation.
 */

import { DISCORD } from './constants.js';
import { logError } from './storage.js';

// ── Discord IPC Opcodes ──
const OPCODE = {
  HANDSHAKE: 0,
  FRAME: 1,
  CLOSE: 2,
  PING: 3,
  PONG: 4,
};

// ── Connection State ──
let ws = null;
let connected = false;
let shouldConnect = false;
let reconnectTimer = null;
let clientId = DISCORD.CLIENT_ID;
let sequence = null;

// ── Event handlers ──
let onActivityCleared = null;

// ── Public Status Getters ──

export function isConnected() {
  return connected;
}

export function wasEverConnected() {
  return shouldConnect;
}

// ── Connect ──

export function connect(opts = {}) {
  if (connected || ws) return;
  shouldConnect = true;
  if (opts.clientId) {
    clientId = opts.clientId;
  }
  _connect();
}

function _connect() {
  if (ws) {
    try {
      ws.close();
    } catch {
      // ignore
    }
    ws = null;
  }

  // Try ports 6463-6472 (Discord tries these in order)
  const port = 6463;
  try {
    ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.onopen = _handleOpen;
    ws.onmessage = _handleMessage;
    ws.onclose = _handleClose;
    ws.onerror = _handleError;
  } catch (err) {
    logError('discord_ws_error', err.message);
    _scheduleReconnect();
  }
}

// ── Disconnect ──

export function disconnect() {
  shouldConnect = false;
  connected = false;
  _clearReconnect();
  if (ws) {
    try {
      _sendFrame(OPCODE.CLOSE, { v: 1, client_id: clientId });
      ws.close();
    } catch {
      // ignore
    }
    ws = null;
  }
}

// ── Activity ──

export async function setActivity(activity) {
  if (!connected) return false;

  const payload = {
    cmd: 'SET_ACTIVITY',
    args: {
      pid: 0,
      activity: {
        details: _truncate(activity.details, 128) || undefined,
        state: _truncate(activity.state, 128) || undefined,
        timestamps:
          activity.currentTime != null
            ? {
                start: Math.floor(Date.now() - activity.currentTime * 1000),
              }
            : undefined,
        assets: activity.artwork
          ? {
              large_image: _truncate(activity.artwork, 256) || undefined,
              large_text: _truncate(activity.largeText || activity.details, 128) || undefined,
            }
          : undefined,
        buttons: activity.url
          ? [{ label: _truncate(activity.buttonLabel || 'Open', 31), url: activity.url }]
          : undefined,
        type: activity.activityType ?? 2, // 2 = Listening (for music)
      },
    },
    nonce: String(Date.now()),
  };

  _sendFrame(OPCODE.FRAME, payload);
  return true;
}

export async function clearActivity() {
  if (!connected) return false;
  const payload = {
    cmd: 'SET_ACTIVITY',
    args: { pid: 0, activity: null },
    nonce: String(Date.now()),
  };
  _sendFrame(OPCODE.FRAME, payload);
  return true;
}

// ── WebSocket Event Handlers ──

function _handleOpen() {
  // Send handshake
  const handshake = {
    v: 1,
    client_id: clientId,
  };
  _sendFrame(OPCODE.HANDSHAKE, handshake);
}

function _handleMessage(event) {
  try {
    const data =
      typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data);
    const frame = JSON.parse(data);
    const opcode = frame.op || frame.opcode;

    switch (opcode) {
      case OPCODE.HANDSHAKE:
        // Shouldn't receive this from Discord
        break;

      case OPCODE.FRAME:
        connected = true;
        sequence = frame.seq || frame.s || null;
        // Discord sends a DISPATCH event with "READY" on successful handshake
        if (frame.t === 'READY' || frame.evt === 'READY') {
          connected = true;
        }
        break;

      case OPCODE.CLOSE:
        connected = false;
        ws = null;
        if (shouldConnect) _scheduleReconnect();
        break;

      case OPCODE.PING:
        _sendFrame(OPCODE.PONG, frame.d || {});
        break;

      case OPCODE.PONG:
        // Heartbeat acknowledged
        break;

      default:
        // Unknown opcode — try to handle as frame
        if (frame.cmd === 'SET_ACTIVITY' || frame.t === 'SET_ACTIVITY') {
          // Response to our activity set
          if (frame.data?.activity === null && onActivityCleared) {
            onActivityCleared();
          }
        }
    }
  } catch (err) {
    logError('discord_message_error', err.message);
  }
}

function _handleClose() {
  const wasConnected = connected;
  connected = false;
  ws = null;
  if (wasConnected) {
    logError('discord_disconnect', 'WebSocket closed');
  }
  if (shouldConnect) _scheduleReconnect();
}

function _handleError() {
  // WebSocket error — close handler will fire next
}

// ── Frame Sending ──

function _sendFrame(opcode, data) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;

  try {
    const payload = JSON.stringify(data);
    const payloadBytes = new TextEncoder().encode(payload);

    // Discord IPC over WebSocket: some versions expect raw JSON,
    // others expect the binary frame format.
    // We send raw JSON which works with Discord's WebSocket transport.
    ws.send(payload);
  } catch (err) {
    logError('discord_send_error', err.message);
  }
}

// ── Reconnect ──

function _scheduleReconnect() {
  _clearReconnect();
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (shouldConnected && !ws) {
      _connect();
    }
  }, 5000);
}

function _clearReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

// ── Helpers ──

function _truncate(str, maxLen) {
  if (!str) return '';
  return String(str).slice(0, maxLen);
}
