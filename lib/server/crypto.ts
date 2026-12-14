import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Encrypts users' private calendar links before they are stored.
 * AES-256-GCM with a random IV per value; the key lives only in the server
 * environment (CALENDAR_LINK_SECRET), never in the database or the browser.
 * Format: v1.<iv>.<auth tag>.<ciphertext>, each part base64url.
 */

function key(): Buffer {
  const raw = process.env.CALENDAR_LINK_SECRET;
  if (!raw) throw new Error("CALENDAR_LINK_SECRET is not set on the server.");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("CALENDAR_LINK_SECRET must be 32 bytes, base64-encoded.");
  return k;
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), body.toString("base64url")].join(".");
}

export function decrypt(token: string): string {
  const [version, iv, tag, body] = token.split(".");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("Unrecognized encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}
