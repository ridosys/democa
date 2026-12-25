import { createHash, createHmac } from "node:crypto";

// A private receipt contains 16 bytes encoded without Base64 padding.
// Keep the original hex format available for pre-existing checkout retries.
export function trackingCodes(secret: string, fingerprint: string) {
  const digest = createHmac("sha256", secret)
    .update("store:" + fingerprint)
    .digest();
  return {
    current: digest.subarray(0, 16).toString("base64url"),
    legacy: digest.toString("hex"),
  };
}

export const trackingCodePattern = /^(?:[A-Za-z0-9_-]{22}|[0-9a-f]{64})$/;

// Only display a code that still matches the original checkout receipt.
export function receiptCode(secret: string | undefined, fingerprint: string, storedHash: string) {
  if (!secret) return null;
  const { current, legacy } = trackingCodes(secret, fingerprint);
  for (const code of [current, legacy]) {
    if (createHash("sha256").update(code).digest("hex") === storedHash) return code;
  }
  return null;
}
