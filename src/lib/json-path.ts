/** JSON path lookup and flatten/unflatten, using the same paths json_diff reports. */

type Token =
  | { type: "key"; name: string }
  | { type: "index"; index: number }
  | { type: "wildcard" }
  | { type: "descend"; name: string | null };

function tokenize(expression: string): Token[] {
  const source = String(expression).trim();
  const tokens: Token[] = [];
  let i = 0;
  if (source.startsWith("$")) i = 1;

  while (i < source.length) {
    const ch = source[i];
    if (ch === ".") {
      if (source[i + 1] === ".") {
        i += 2;
        let name = "";
        while (i < source.length && source[i] !== "." && source[i] !== "[") name += source[i++];
        tokens.push({ type: "descend", name: name === "" ? null : name });
        continue;
      }
      i++;
      if (source[i] === "*") {
        tokens.push({ type: "wildcard" });
        i++;
        continue;
      }
      let name = "";
      while (i < source.length && source[i] !== "." && source[i] !== "[") name += source[i++];
      if (name === "") throw new Error(`empty key in path "${expression}"`);
      tokens.push({ type: "key", name });
      continue;
    }
    if (ch === "[") {
      const end = source.indexOf("]", i);
      if (end === -1) throw new Error(`unclosed [ in path "${expression}"`);
      const inner = source.slice(i + 1, end).trim();
      i = end + 1;
      if (inner === "*") tokens.push({ type: "wildcard" });
      else if (/^-?\d+$/.test(inner)) tokens.push({ type: "index", index: Number(inner) });
      else tokens.push({ type: "key", name: inner.replace(/^(['"])(.*)\1$/, "$2") });
      continue;
    }
    if (ch === "*") {
      tokens.push({ type: "wildcard" });
      i++;
      continue;
    }
    let name = "";
    while (i < source.length && source[i] !== "." && source[i] !== "[") name += source[i++];
    tokens.push({ type: "key", name });
  }
  return tokens;
}

export interface PathMatch {
  path: string;
  value: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function descend(value: unknown, path: string, name: string | null, out: PathMatch[], limit: number): void {
  if (out.length >= limit) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => descend(item, `${path}[${index}]`, name, out, limit));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${path}.${key}`;
    if (name === null || key === name) out.push({ path: childPath, value: child });
    descend(child, childPath, name, out, limit);
  }
}

/**
 * Read values out of a JSON document with a path such as `$.user.roles[0]`,
 * `$.items[*].name` or `$..id`. Returns every match with its full path.
 */
export function getJsonPath(value: unknown, expression: string, options: { limit?: number } = {}): { matches: PathMatch[]; count: number; path: string } {
  const limit = Math.max(1, options.limit ?? 200);
  const tokens = tokenize(expression);
  let frontier: PathMatch[] = [{ path: "$", value }];

  for (const token of tokens) {
    const next: PathMatch[] = [];
    for (const item of frontier) {
      if (next.length >= limit) break;
      if (token.type === "key") {
        if (isRecord(item.value) && !Array.isArray(item.value) && Object.prototype.hasOwnProperty.call(item.value, token.name)) {
          next.push({ path: `${item.path}.${token.name}`, value: (item.value as Record<string, unknown>)[token.name] });
        }
      } else if (token.type === "index") {
        if (Array.isArray(item.value)) {
          const index = token.index < 0 ? item.value.length + token.index : token.index;
          if (index >= 0 && index < item.value.length) next.push({ path: `${item.path}[${index}]`, value: item.value[index] });
        }
      } else if (token.type === "wildcard") {
        if (Array.isArray(item.value)) {
          item.value.forEach((child, index) => next.push({ path: `${item.path}[${index}]`, value: child }));
        } else if (isRecord(item.value)) {
          for (const [key, child] of Object.entries(item.value)) next.push({ path: `${item.path}.${key}`, value: child });
        }
      } else {
        const found: PathMatch[] = [];
        descend(item.value, item.path, token.name, found, limit);
        next.push(...found);
      }
    }
    frontier = next.slice(0, limit);
  }

  return { matches: frontier, count: frontier.length, path: expression };
}

function flattenInto(value: unknown, path: string, out: Record<string, unknown>): void {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      out[path] = [];
      return;
    }
    value.forEach((item, index) => flattenInto(item, `${path}[${index}]`, out));
    return;
  }
  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      out[path] = {};
      return;
    }
    for (const [key, child] of entries) flattenInto(child, path === "$" ? `$.${key}` : `${path}.${key}`, out);
    return;
  }
  out[path] = value;
}

export interface FlattenResult {
  flat: Record<string, unknown>;
  keys: number;
  maxDepth: number;
}

/** Flatten a nested JSON document into `$.a.b[0]` keys. */
export function flattenJson(value: unknown): FlattenResult {
  const flat: Record<string, unknown> = {};
  flattenInto(value, "$", flat);
  const keys = Object.keys(flat);
  const maxDepth = keys.reduce((depth, key) => Math.max(depth, key.split(".").length), 0);
  return { flat, keys: keys.length, maxDepth };
}

/** Rebuild a nested document from flattened keys. */
export function unflattenJson(flat: Record<string, unknown>): { value: unknown; keys: number } {
  if (!isRecord(flat)) throw new Error("flat must be an object of path -> value");
  let root: unknown = {};
  for (const [key, value] of Object.entries(flat)) {
    const tokens = tokenize(key);
    if (tokens.length === 0) {
      root = value;
      continue;
    }
    let cursor = root as Record<string, unknown> | unknown[];
    tokens.forEach((token, index) => {
      const last = index === tokens.length - 1;
      const key2 = token.type === "key" ? token.name : token.type === "index" ? token.index : "*";
      if (last) {
        if (Array.isArray(cursor) && typeof key2 === "number") cursor[key2] = value;
        else (cursor as Record<string, unknown>)[String(key2)] = value;
        return;
      }
      const nextToken = tokens[index + 1];
      const wantArray = nextToken.type === "index";
      const container: unknown = wantArray ? [] : {};
      if (Array.isArray(cursor) && typeof key2 === "number") {
        if (cursor[key2] === undefined) cursor[key2] = container;
        cursor = cursor[key2] as Record<string, unknown> | unknown[];
      } else {
        const record = cursor as Record<string, unknown>;
        if (record[String(key2)] === undefined) record[String(key2)] = container;
        cursor = record[String(key2)] as Record<string, unknown> | unknown[];
      }
    });
  }
  return { value: root, keys: Object.keys(flat).length };
}
