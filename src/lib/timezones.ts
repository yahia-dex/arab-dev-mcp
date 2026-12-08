/** Convert instants between IANA timezones and show the offsets involved. */
import { offsetAt, zonedToUtc } from "./dates.js";

function parts(ts: number, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const out: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(ts))) out[part.type] = part.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour === "24" ? "00" : out.hour),
    minute: Number(out.minute),
    second: Number(out.second),
  };
}

export function formatZoned(ts: number, timeZone: string): string {
  const p = parts(ts, timeZone);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

function offsetLabel(ts: number, timeZone: string): string {
  const offsetMinutes = Math.round(offsetAt(ts, timeZone) / 60000);
  const sign = offsetMinutes < 0 ? "-" : "+";
  const absolute = Math.abs(offsetMinutes);
  return `${sign}${String(Math.floor(absolute / 60)).padStart(2, "0")}:${String(absolute % 60).padStart(2, "0")}`;
}

export interface ZoneView {
  zone: string;
  local: string;
  offset: string;
  offsetHours: number;
  weekday: string;
}

export interface TimeConversion {
  instant: string;
  from: ZoneView;
  to: ZoneView;
  differenceHours: number;
  sameDate: boolean;
  assumed: boolean;
}

/**
 * Convert a wall-clock time from one timezone to another. Input without an
 * offset is read in the `from` zone; input with `Z` or an offset is an instant
 * and `from` only describes where it was written.
 */
export function convertTime(input: string, options: { from?: string; to: string }): TimeConversion {
  const to = options.to;
  const from = options.from ?? "Africa/Cairo";
  const text = String(input).trim();
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/.test(text);
  let ts: number;
  let assumed = false;

  if (hasOffset) {
    ts = new Date(text).getTime();
  } else {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
    if (!match) throw new Error(`cannot read "${input}" as a date; use YYYY-MM-DD or an ISO datetime`);
    ts = zonedToUtc(Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4] ?? "0"), Number(match[5] ?? "0"), from) + Number(match[6] ?? "0") * 1000;
    assumed = true;
  }
  if (Number.isNaN(ts)) throw new Error(`invalid date "${input}"`);

  const view = (zone: string): ZoneView => {
    const p = parts(ts, zone);
    return {
      zone,
      local: formatZoned(ts, zone),
      offset: offsetLabel(ts, zone),
      offsetHours: Math.round((offsetAt(ts, zone) / 3600000) * 100) / 100,
      weekday: new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(new Date(ts)),
    };
  };

  const fromView = view(from);
  const toView = view(to);
  return {
    instant: new Date(ts).toISOString(),
    from: fromView,
    to: toView,
    differenceHours: Math.round((toView.offsetHours - fromView.offsetHours) * 100) / 100,
    sameDate: fromView.local.slice(0, 10) === toView.local.slice(0, 10),
    assumed,
  };
}
