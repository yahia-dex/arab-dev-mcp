/** Hashing, HMAC, base64 and JWT decoding. */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type HashAlgorithm = "md5" | "sha1" | "sha256" | "sha512";

export function hashText(text: string, algorithm: HashAlgorithm = "sha256", encoding: "hex" | "base64" = "hex"): string {
  return createHash(algorithm).update(text, "utf8").digest(encoding);
}

export function hmacText(text: string, key: string, algorithm: HashAlgorithm = "sha256", encoding: "hex" | "base64" = "hex"): string {
  return createHmac(algorithm, key).update(text, "utf8").digest(encoding);
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function base64Encode(text: string, urlSafe = false): string {
  const out = Buffer.from(text, "utf8").toString("base64");
  return urlSafe ? out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : out;
}

export function base64Decode(text: string): string {
  const normalized = text.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) throw new Error("input is not valid base64");
  return Buffer.from(padded, "base64").toString("utf8");
}

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expiresAt: string | null;
  issuedAt: string | null;
  expired: boolean | null;
  secondsUntilExpiry: number | null;
  warnings: string[];
}

/** Decode a JWT without verifying it (inspection only). */
export function decodeJwt(token: string, now: Date = new Date()): JwtDecoded {
  const parts = token.trim().split(".");
  if (parts.length !== 3) throw new Error("a JWT must have three dot-separated parts");
  const parse = (segment: string): Record<string, unknown> => {
    const json = base64Decode(segment);
    const value: unknown = JSON.parse(json);
    if (value === null || typeof value !== "object") throw new Error("JWT segment is not a JSON object");
    return value as Record<string, unknown>;
  };
  const header = parse(parts[0]);
  const payload = parse(parts[1]);
  const exp = typeof payload.exp === "number" ? payload.exp : null;
  const iat = typeof payload.iat === "number" ? payload.iat : null;
  const warnings = ["Signature is not verified. Only use this to inspect claims."];
  if (header.alg === "none") warnings.push("alg is \"none\": this token is unsigned and must never be trusted.");
  return {
    header,
    payload,
    signature: parts[2],
    expiresAt: exp === null ? null : new Date(exp * 1000).toISOString(),
    issuedAt: iat === null ? null : new Date(iat * 1000).toISOString(),
    expired: exp === null ? null : exp * 1000 <= now.getTime(),
    secondsUntilExpiry: exp === null ? null : Math.round(exp - now.getTime() / 1000),
    warnings,
  };
}
