/** 5-field cron parsing with timezone-aware next-run calculation. */
import { zonedToUtc } from "./dates.js";

export interface CronSpec {
  minutes: number[];
  hours: number[];
  dom: number[];
  months: number[];
  dow: number[];
  domRestricted: boolean;
  dowRestricted: boolean;
  source: string;
}

interface FieldResult {
  values: number[];
  restricted: boolean;
}

function parseField(field: string, min: number, max: number, name: string): FieldResult {
  if (field.trim() === "") throw new Error(`${name} field is empty`);
  const values = new Set<number>();
  let restricted = false;
  for (const part of field.split(",")) {
    const trimmed = part.trim();
    if (trimmed === "") throw new Error(`${name} field has an empty entry`);
    const [rangePartRaw, stepPartRaw] = trimmed.split("/");
    let step = 1;
    if (stepPartRaw !== undefined) {
      step = Number(stepPartRaw);
      if (!Number.isInteger(step) || step < 1) throw new Error(`${name} step "${stepPartRaw}" is not a positive integer`);
    }
    let start: number;
    let end: number;
    if (rangePartRaw === "*") {
      start = min;
      end = max;
    } else if (rangePartRaw.includes("-")) {
      const [a, b] = rangePartRaw.split("-");
      start = Number(a);
      end = Number(b);
      restricted = true;
    } else {
      start = Number(rangePartRaw);
      end = stepPartRaw !== undefined ? max : start;
      restricted = true;
    }
    if (!Number.isInteger(start) || !Number.isInteger(end)) throw new Error(`${name} field "${trimmed}" is not numeric`);
    if (start < min || end > max || start > end) {
      throw new Error(`${name} field "${trimmed}" is outside ${min}-${max}`);
    }
    for (let value = start; value <= end; value += step) values.add(value);
  }
  return { values: [...values].sort((a, b) => a - b), restricted };
}

export function parseCron(expression: string): CronSpec {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("a cron expression needs exactly 5 fields: minute hour day-of-month month day-of-week");
  const minutes = parseField(fields[0], 0, 59, "minute");
  const hours = parseField(fields[1], 0, 23, "hour");
  const dom = parseField(fields[2], 1, 31, "day-of-month");
  const months = parseField(fields[3], 1, 12, "month");
  const dowRaw = parseField(fields[4], 0, 7, "day-of-week");
  const dowValues = [...new Set(dowRaw.values.map((v) => (v === 7 ? 0 : v)))].sort((a, b) => a - b);
  return {
    minutes: minutes.values,
    hours: hours.values,
    dom: dom.values,
    months: months.values,
    dow: dowValues,
    domRestricted: dom.restricted,
    dowRestricted: dowRaw.restricted,
    source: expression.trim(),
  };
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: number;
}

export function localParts(ts: number, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(ts))) out[p.type] = p.value;
  const hour = Number(out.hour) === 24 ? 0 : Number(out.hour);
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour,
    minute: Number(out.minute),
    dow: WEEKDAY_INDEX[out.weekday] ?? 0,
  };
}

/** Next `count` fire times of a cron expression, computed in the given timezone. */
export function nextRuns(expression: string, from: Date, timeZone: string, count: number): Date[] {
  const spec = parseCron(expression);
  const results: Date[] = [];
  const startTs = from.getTime();
  let lastTs = startTs;
  for (let dayOffset = 0; dayOffset <= 800 && results.length < count; dayOffset++) {
    const probe = startTs + dayOffset * 86400000;
    const p = localParts(probe, timeZone);
    if (!spec.months.includes(p.month)) continue;
    const domMatches = spec.dom.includes(p.day);
    const dowMatches = spec.dow.includes(p.dow);
    const dayMatches =
      spec.domRestricted && spec.dowRestricted ? domMatches || dowMatches : domMatches && dowMatches;
    if (!dayMatches) continue;
    for (const hour of spec.hours) {
      for (const minute of spec.minutes) {
        const ts = zonedToUtc(p.year, p.month, p.day, hour, minute, timeZone);
        if (ts <= startTs || ts <= lastTs) continue;
        const check = localParts(ts, timeZone);
        if (check.hour !== hour || check.minute !== minute) continue;
        results.push(new Date(ts));
        lastTs = ts;
        if (results.length >= count) return results;
      }
    }
  }
  return results;
}
