/** URL parsing, building, query-string editing and relative resolution. */

export interface UrlReport {
  href: string;
  protocol: string;
  origin: string;
  host: string;
  hostname: string;
  port: string | null;
  pathname: string;
  hash: string;
  query: Record<string, string | string[]>;
  params: Array<{ key: string; value: string }>;
}

function queryReport(url: URL): { query: Record<string, string | string[]>; params: Array<{ key: string; value: string }> } {
  const query: Record<string, string | string[]> = {};
  const params: Array<{ key: string; value: string }> = [];
  for (const [key, value] of url.searchParams.entries()) {
    params.push({ key, value });
    const existing = query[key];
    if (existing === undefined) query[key] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else query[key] = [existing, value];
  }
  return { query, params };
}

/** Break a URL into the parts a client actually needs, with repeated query keys kept. */
export function parseUrl(input: string, options: { base?: string } = {}): UrlReport {
  const url = options.base ? new URL(String(input), options.base) : new URL(String(input));
  const { query, params } = queryReport(url);
  return {
    href: url.href,
    protocol: url.protocol.replace(/:$/, ""),
    origin: url.origin,
    host: url.host,
    hostname: url.hostname,
    port: url.port === "" ? null : url.port,
    pathname: url.pathname,
    hash: url.hash,
    query,
    params,
  };
}

export interface BuildInput {
  protocol?: string;
  host?: string;
  pathname?: string;
  query?: Record<string, string | number | boolean | Array<string | number | boolean>>;
  hash?: string;
}

/** Build a URL from parts, encoding the query string properly. */
export function buildUrl(input: BuildInput): UrlReport {
  const protocol = (input.protocol ?? "https").replace(/:$/, "");
  const host = input.host ?? "";
  if (host === "") throw new Error("host is required to build a URL");
  const url = new URL(`${protocol}://${host}`);
  url.pathname = input.pathname ?? "/";
  for (const [key, value] of Object.entries(input.query ?? {})) {
    if (Array.isArray(value)) for (const item of value) url.searchParams.append(key, String(item));
    else url.searchParams.set(key, String(value));
  }
  if (input.hash) url.hash = input.hash.startsWith("#") ? input.hash : `#${input.hash}`;
  const { query, params } = queryReport(url);
  return {
    href: url.href,
    protocol: url.protocol.replace(/:$/, ""),
    origin: url.origin,
    host: url.host,
    hostname: url.hostname,
    port: url.port === "" ? null : url.port,
    pathname: url.pathname,
    hash: url.hash,
    query,
    params,
  };
}

/** Set, replace or drop query parameters on an existing URL. */
export function editUrlParams(
  input: string,
  options: { set?: Record<string, string | number | boolean | null>; remove?: string[] },
): { href: string; changed: number; query: Record<string, string | string[]> } {
  const url = new URL(String(input));
  let changed = 0;
  for (const key of options.remove ?? []) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed++;
    }
  }
  for (const [key, value] of Object.entries(options.set ?? {})) {
    if (value === null) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed++;
      }
      continue;
    }
    if (url.searchParams.get(key) !== String(value)) changed++;
    url.searchParams.set(key, String(value));
  }
  return { href: url.href, changed, query: queryReport(url).query };
}

/** Resolve a relative reference against a base URL, the way a browser would. */
export function resolveUrl(base: string, relative: string): { href: string; sameOrigin: boolean } {
  const baseUrl = new URL(String(base));
  const resolved = new URL(String(relative), baseUrl);
  return { href: resolved.href, sameOrigin: resolved.origin === baseUrl.origin };
}
