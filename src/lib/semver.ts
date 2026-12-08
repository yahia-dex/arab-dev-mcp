/** Semantic version parsing, comparison, incrementing and range checks (no dependencies). */

export interface SemVer {
  raw: string;
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  build: string[];
}

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/;

/** Parse a strict semantic version. Throws with the reason when it is not one. */
export function parseSemver(input: string): SemVer {
  const text = String(input).trim();
  const match = SEMVER_RE.exec(text);
  if (!match) throw new Error(`"${input}" is not a semantic version (expected major.minor.patch)`);
  return {
    raw: text,
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
    build: match[5] ? match[5].split(".") : [],
  };
}

function compareIdentifier(a: string, b: string): number {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) return Number(a) - Number(b);
  if (aNumeric) return -1;
  if (bNumeric) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** -1, 0 or 1, following the semver precedence rules including prereleases. */
export function compareSemver(a: string | SemVer, b: string | SemVer): number {
  const left = typeof a === "string" ? parseSemver(a) : a;
  const right = typeof b === "string" ? parseSemver(b) : b;
  for (const key of ["major", "minor", "patch"] as const) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1;
  }
  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0;
  if (left.prerelease.length === 0) return 1;
  if (right.prerelease.length === 0) return -1;
  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let i = 0; i < length; i++) {
    const one = left.prerelease[i];
    const two = right.prerelease[i];
    if (one === undefined) return -1;
    if (two === undefined) return 1;
    const diff = compareIdentifier(one, two);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
}

export type ReleaseType = "major" | "minor" | "patch" | "premajor" | "preminor" | "prepatch" | "prerelease";

/** Increment a version. Prerelease releases keep or set the given identifier. */
export function bumpSemver(input: string, release: ReleaseType, preid = "beta"): string {
  const version = parseSemver(input);
  const format = (v: SemVer): string => `${v.major}.${v.minor}.${v.patch}${v.prerelease.length ? `-${v.prerelease.join(".")}` : ""}`;
  const next: SemVer = { ...version, prerelease: [], build: [] };

  switch (release) {
    case "major":
      return `${version.major + 1}.0.0`;
    case "minor":
      return `${version.major}.${version.minor + 1}.0`;
    case "patch":
      return `${version.major}.${version.minor}.${version.patch + 1}`;
    case "premajor":
      next.major = version.major + 1;
      next.minor = 0;
      next.patch = 0;
      next.prerelease = [preid, "0"];
      return format(next);
    case "preminor":
      next.minor = version.minor + 1;
      next.patch = 0;
      next.prerelease = [preid, "0"];
      return format(next);
    case "prepatch":
      next.patch = version.patch + 1;
      next.prerelease = [preid, "0"];
      return format(next);
    case "prerelease": {
      if (version.prerelease.length === 0) {
        next.patch = version.patch + 1;
        next.prerelease = [preid, "0"];
        return format(next);
      }
      const parts = version.prerelease.slice();
      const last = parts[parts.length - 1];
      if (/^\d+$/.test(last)) parts[parts.length - 1] = String(Number(last) + 1);
      else parts.push("0");
      next.prerelease = parts;
      return format(next);
    }
    default:
      throw new Error(`unknown release type "${String(release)}"; use major, minor, patch, premajor, preminor, prepatch or prerelease`);
  }
}

interface Comparator {
  op: ">" | ">=" | "<" | "<=" | "=";
  version: SemVer;
}

const PARTIAL_RE = /^(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?$/;

function upperBound(version: SemVer, field: "major" | "minor"): SemVer {
  const next: SemVer = { raw: "", major: version.major, minor: version.minor, patch: version.patch, prerelease: [], build: [] };
  if (field === "major") {
    next.major += 1;
    next.minor = 0;
    next.patch = 0;
  } else {
    next.minor += 1;
    next.patch = 0;
  }
  return next;
}

function parseComparatorSet(text: string): Comparator[] {
  const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text.trim());
  if (hyphen) {
    const low = parseSemver(hyphen[1].includes(".") && hyphen[1].split(".").length === 3 ? hyphen[1] : `${hyphen[1]}.0`);
    const highParts = hyphen[2].split(".");
    const high = parseSemver(highParts.length === 3 ? hyphen[2] : `${hyphen[2]}.0`);
    const comparators: Comparator[] = [{ op: ">=", version: low }];
    if (highParts.length >= 3) comparators.push({ op: "<=", version: high });
    else comparators.push({ op: "<", version: upperBound(high, highParts.length === 2 ? "minor" : "major") });
    return comparators;
  }

  const comparators: Comparator[] = [];
  for (const token of text.trim().split(/\s+/)) {
    if (token === "" || token === "*" || token === "x" || token === "X") continue;
    const caret = token.startsWith("^");
    const tilde = token.startsWith("~");
    const operator = caret ? "^" : tilde ? "~" : /^(>=|<=|>|<|=)/.exec(token)?.[1] ?? "=";
    const raw = caret || tilde ? token.slice(1) : token.replace(/^(>=|<=|>|<|=)/, "");
    const match = PARTIAL_RE.exec(raw);
    if (!match) throw new Error(`cannot read version range "${token}"`);
    const [, majorRaw, minorRaw, patchRaw, pre] = match;
    const wildcard = (value: string | undefined): boolean => value === undefined || value === "*" || value.toLowerCase() === "x";
    const major = Number(majorRaw);
    const minor = wildcard(minorRaw) ? 0 : Number(minorRaw);
    const patch = wildcard(patchRaw) ? 0 : Number(patchRaw);
    const version: SemVer = { raw, major, minor, patch, prerelease: pre ? pre.split(".") : [], build: [] };

    if (caret) {
      comparators.push({ op: ">=", version });
      if (major > 0 || wildcard(minorRaw)) comparators.push({ op: "<", version: upperBound(version, "major") });
      else if (minor > 0 || wildcard(patchRaw)) comparators.push({ op: "<", version: upperBound(version, "minor") });
      else comparators.push({ op: "<", version: { ...version, patch: version.patch + 1 } });
      continue;
    }
    if (tilde) {
      comparators.push({ op: ">=", version });
      comparators.push({ op: "<", version: upperBound(version, wildcard(minorRaw) ? "major" : "minor") });
      continue;
    }
    if (wildcard(minorRaw)) {
      comparators.push({ op: ">=", version });
      comparators.push({ op: "<", version: upperBound(version, "major") });
      continue;
    }
    if (wildcard(patchRaw)) {
      comparators.push({ op: ">=", version });
      comparators.push({ op: "<", version: upperBound(version, "minor") });
      continue;
    }
    comparators.push({ op: operator as Comparator["op"], version });
  }
  return comparators;
}

export interface SatisfyResult {
  satisfies: boolean;
  range: string;
  version: string;
  reason: string;
}

/** Check a version against a range: exact, ^, ~, >=, <, *, x, hyphen ranges and || unions. */
export function satisfiesSemver(version: string, range: string): SatisfyResult {
  const parsed = parseSemver(version);
  const text = String(range).trim();
  if (text === "" || text === "*" || text === "latest") {
    return { satisfies: true, range: text, version: version.trim(), reason: "empty or wildcard range matches everything" };
  }
  const sets = text.split("||").map((part) => parseComparatorSet(part));
  const check = (comparators: Comparator[]): boolean => {
    for (const comparator of comparators) {
      const diff = compareSemver(parsed, comparator.version);
      const ok =
        comparator.op === ">=" ? diff >= 0
          : comparator.op === "<=" ? diff <= 0
            : comparator.op === ">" ? diff > 0
              : comparator.op === "<" ? diff < 0
                : diff === 0;
      if (!ok) return false;
    }
    if (parsed.prerelease.length > 0) {
      const mentionsPrerelease = comparators.some(
        (c) => c.version.prerelease.length > 0 && c.version.major === parsed.major && c.version.minor === parsed.minor && c.version.patch === parsed.patch,
      );
      if (!mentionsPrerelease) return false;
    }
    return true;
  };
  const satisfies = sets.some(check);
  return { satisfies, range: text, version: version.trim(), reason: satisfies ? "matches at least one comparator set" : "does not satisfy any comparator set in the range" };
}

export interface SemverReport {
  input: string;
  valid: boolean;
  parsed: SemVer | null;
  error: string | null;
}

/** Parse a version and report cleanly instead of throwing. */
export function inspectSemver(input: string): SemverReport {
  try {
    return { input: String(input), valid: true, parsed: parseSemver(input), error: null };
  } catch (error) {
    return { input: String(input), valid: false, parsed: null, error: error instanceof Error ? error.message : String(error) };
  }
}
