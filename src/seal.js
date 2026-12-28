/* Locks and unlocks what goes through the mailbox. The key comes from the invitation code and never leaves the device. */
export const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export const raw = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const utf = (s) => new TextEncoder().encode(s);
export const join = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
const stretch = async (secret, salt, info, bits) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: typeof info === "string" ? utf(info) : info }, await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]), bits));

const kept = new Map();
export const keysOf = (code) => { if (!kept.has(code)) kept.set(code, (async () => { const c = utf(code), salt = utf("scribehaven"); return { room: [...(await stretch(c, salt, "room", 128))].map((x) => x.toString(16).padStart(2, "0")).join(""), key: await crypto.subtle.importKey("raw", await stretch(c, salt, "key", 256), "AES-GCM", false, ["encrypt", "decrypt"]) }; })()); return kept.get(code); };
const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
export const lock = async (key, u) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await pipe(u, new CompressionStream("gzip"))))); };
export const unlock = async (key, u) => pipe(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, key, u.subarray(12))), new DecompressionStream("gzip"));

/* A nudge for a closed app, locked for that one device (RFC 8291), so the service in between can't read it */
export async function lockFor(sub, text) {
  const theirs = raw(sub.p), auth = raw(sub.a), salt = crypto.getRandomValues(new Uint8Array(16)), EC = { name: "ECDH", namedCurve: "P-256" };
  const mine = await crypto.subtle.generateKey(EC, true, ["deriveBits"]), pub = new Uint8Array(await crypto.subtle.exportKey("raw", mine.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, EC, false, []) }, mine.privateKey, 256));
  const ikm = await stretch(shared, auth, join(utf("WebPush: info\0"), theirs, pub), 256);
  const key = await crypto.subtle.importKey("raw", await stretch(ikm, salt, "Content-Encoding: aes128gcm\0", 128), "AES-GCM", false, ["encrypt"]), iv = await stretch(ikm, salt, "Content-Encoding: nonce\0", 96);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, join(utf(text), new Uint8Array([2]))));
  return b64(join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body));
}
