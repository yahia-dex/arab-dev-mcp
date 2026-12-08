/** ID generation: uuid v4, time-ordered uuid v7, ULID and nanoid. */
import { randomBytes, randomInt } from "node:crypto";

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function uuidv4(): string {
  return crypto.randomUUID();
}

/** RFC 9562 UUIDv7: 48-bit millisecond timestamp + random, sorts by creation time. */
export function uuidv7(now: number = Date.now()): string {
  const bytes = randomBytes(16);
  const ts = BigInt(now);
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = hex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** ULID: 26 characters, lexicographically sortable by time. */
export function ulid(now: number = Date.now()): string {
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const random = randomBytes(16);
  let out = time;
  for (let i = 0; i < 16; i++) out += CROCKFORD[random[i] % 32];
  return out;
}

const NANOID_ALPHABET = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";

export function nanoid(size = 21, alphabet = NANOID_ALPHABET): string {
  if (size < 1 || size > 1024) throw new Error("size must be between 1 and 1024");
  if (alphabet.length < 2 || alphabet.length > 255) throw new Error("alphabet must have 2-255 characters");
  let out = "";
  for (let i = 0; i < size; i++) out += alphabet[randomInt(0, alphabet.length)];
  return out;
}

export const id_generate_kinds = ["uuid4", "uuid7", "ulid", "nanoid"] as const;
export type IdKind = (typeof id_generate_kinds)[number];

/** Generate `count` identifiers of the requested kind, with an optional prefix. */
export function generateIds(options: { kind: string; count: number; prefix?: string; size?: number }): {
  kind: IdKind;
  count: number;
  ids: string[];
} {
  const kind = options.kind as IdKind;
  if (!id_generate_kinds.includes(kind)) throw new Error(`kind must be one of: ${id_generate_kinds.join(", ")}`);
  const count = Math.trunc(options.count);
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error("count must be between 1 and 100");
  const prefix = options.prefix ?? "";
  if (!/^[A-Za-z0-9_:-]*$/.test(prefix)) throw new Error("prefix may only contain letters, digits, _, : and -");
  const size = options.size ?? 21;
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const base =
      kind === "uuid4" ? uuidv4() : kind === "uuid7" ? uuidv7() : kind === "ulid" ? ulid() : nanoid(size);
    ids.push(`${prefix}${base}`);
  }
  return { kind, count, ids };
}
