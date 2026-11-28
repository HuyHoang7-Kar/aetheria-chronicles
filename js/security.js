/* ============================================================================
   SECURITY MODULE — CLIENT HARDENING & INTEGRITY-VERIFIED ENCRYPTED SAVE
   - Blocks right-click context menu & DevTools inspection shortcuts.
   - secureSave(key, data) / secureLoad(key): XOR cipher + UTF-8 Base64 + dual FNV-1a checksum.
   ============================================================================ */
const Security = (() => {
  const PREFIX = 'AETH_SEC_V1:';
  const SECRET_PEPPER = 'Aetheria#Chronicles!7Realms@2026$AntiTamper';
  let lastTamperDetected = false;

  /** Dual salted FNV-1a 32-bit integrity hash -> 16-char hex digest */
  function computeChecksum(str) {
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    const salted = SECRET_PEPPER + '|' + str + '|' + str.length;
    for (let i = 0; i < salted.length; i++) {
      const c = salted.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + (i & 255));
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  /** UTF-8 safe string <-> byte helpers */
  function strToBytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const enc = unescape(encodeURIComponent(str));
    const out = new Uint8Array(enc.length);
    for (let i = 0; i < enc.length; i++) out[i] = enc.charCodeAt(i);
    return out;
  }

  function bytesToStr(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  /** Rotating-key XOR cipher bound to the specific storage key */
  function xorBytes(bytes, keyName) {
    const kStr = SECRET_PEPPER + ':' + keyName;
    const kBytes = strToBytes(kStr);
    const kLen = kBytes.length;
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      const mask = (kBytes[i % kLen] ^ ((i * 31 + 17) & 0xff)) & 0xff;
      out[i] = bytes[i] ^ mask;
    }
    return out;
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    if (typeof btoa === 'function') return btoa(bin);
    return Buffer.from(bytes).toString('base64');
  }

  function base64ToBytes(b64) {
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  /** Encode any JSON-serializable object into tamper-proof string */
  function encodePayload(key, data) {
    const json = JSON.stringify(data);
    const checksum = computeChecksum(key + ':' + json);
    const xored = xorBytes(strToBytes(json), key);
    return PREFIX + checksum + ':' + bytesToBase64(xored);
  }

  /** Decode and verify checksum; returns parsed object or null if tampered/corrupt */
  function decodePayload(key, raw) {
    lastTamperDetected = false;
    if (!raw || typeof raw !== 'string') return null;

    if (!raw.startsWith(PREFIX)) {
      // Legacy unencrypted JSON fallback (for honest migration from earlier saves)
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (e) {}
      lastTamperDetected = true;
      return null;
    }

    const body = raw.slice(PREFIX.length);
    const sep = body.indexOf(':');
    if (sep !== 16) { lastTamperDetected = true; return null; }

    const storedSum = body.slice(0, 16);
    const b64 = body.slice(17);
    try {
      const plainBytes = xorBytes(base64ToBytes(b64), key);
      const json = bytesToStr(plainBytes);
      const expectedSum = computeChecksum(key + ':' + json);
      if (storedSum !== expectedSum) {
        lastTamperDetected = true;
        return null;
      }
      return JSON.parse(json);
    } catch (e) {
      lastTamperDetected = true;
      return null;
    }
  }

  function secureSave(key, data) {
    try {
      const encoded = encodePayload(key, data);
      localStorage.setItem(key, encoded);
      return encoded;
    } catch (e) {
      return null;
    }
  }

  function secureLoad(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const decoded = decodePayload(key, raw);
      if (decoded && !raw.startsWith(PREFIX)) {
        // Auto-upgrade legacy plain JSON save to encrypted format
        secureSave(key, decoded);
      }
      return decoded;
    } catch (e) {
      lastTamperDetected = true;
      return null;
    }
  }

  /** Disable Right-Click & DevTools shortcuts cleanly in browser */
  function installGuards() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    document.addEventListener('contextmenu', e => {
      // Allow context menu inside editable save/chat boxes for copy-paste UX
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      e.preventDefault();
    });

    window.addEventListener('keydown', e => {
      const k = (e.key || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const isF12 = e.key === 'F12' || e.keyCode === 123;
      const isDevTools = ctrlOrMeta && e.shiftKey && (k === 'i' || k === 'j' || k === 'c');
      const isViewSource = ctrlOrMeta && !e.shiftKey && k === 'u';
      if (isF12 || isDevTools || isViewSource) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }, true);
  }

  installGuards();

  return {
    secureSave,
    secureLoad,
    encodePayload,
    decodePayload,
    wasTampered: () => lastTamperDetected
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Security;
}
