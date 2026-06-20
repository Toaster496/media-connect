globalThis.chrome = {
  runtime: {
    connectNative: () => ({
      onMessage: { addListener: () => {} },
      onDisconnect: { addListener: () => {} },
      postMessage: (...args) => { console.log('postMessage:', typeof args[0], args[0].slice(0, 60)); },
      disconnect: () => {},
    }),
    lastError: null,
  },
  storage: {
    local: { get: () => Promise.resolve({}), set: () => Promise.resolve(), onChanged: { addListener: () => {} } },
    sync: { get: () => Promise.resolve({}), set: () => Promise.resolve(), onChanged: { addListener: () => {} } },
    onChanged: { addListener: () => {} },
  },
};

console.log('TextEncoder:', typeof TextEncoder);
console.log('btoa:', typeof btoa);

const json = JSON.stringify({ type: 'handshake', version: '1.0', client: 'test' });
console.log('json:', json);
const bytes = new TextEncoder().encode(json);
console.log('bytes length:', bytes.length);
const buffer = new ArrayBuffer(4 + bytes.length);
new DataView(buffer).setUint32(0, bytes.length, true);
new Uint8Array(buffer, 4).set(bytes);

const uint8 = new Uint8Array(buffer);
let binary = '';
for (let i = 0; i < uint8.length; i += 8192) {
  binary += String.fromCharCode.apply(null, uint8.subarray(i, i + 8192));
}
console.log('binary length:', binary.length);
const b64 = btoa(binary);
console.log('b64:', b64);

// Now import and test
const mod = await import('../src/lib/discord-bridge.js');
console.log('calling connect...');
mod.connect();
console.log('done');
