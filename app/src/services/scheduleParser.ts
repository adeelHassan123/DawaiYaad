// Turns prescription items and the patient's daily routine into alarm times.
// Pure functions only (no React, no network) so it can be unit tested and used in the background.

import { dayPartFor, type DayPart } from '../i18n/strings';
import type { DoseSlot, MealTiming } from '../types/models';

export const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;

export const SLOTS: readonly DoseSlot[] = ['morning', 'noon', 'night'];

export interface ScheduleItem {
  id: string;
  medicine_name: string;
  strength: string | null;
  form: string | null;
  morning: number;
  noon: number;
  night: number;
  timing: MealTiming;
  duration_days: number | null;
  as_needed: boolean;
  dose_note?: string | null;
}

// Postgres time strings, e.g. "08:00:00".
export interface Routine {
  breakfast_time: string;
  lunch_time: string;
  dinner_time: string;
  sleep_time: string;
}

export interface SlotDose {
  itemId: string;
  name: string;
  strength: string | null;
  form: string | null;
  slot: DoseSlot;
  amount: number;
  amountLabel: string;
  timing: MealTiming;
  timingLabel: string;
  doseNote: string | null;
}

export interface ScheduleSlot {
  key: string;
  minutes: number;
  timeLabel: string;
  dayPart: DayPart;
  doses: SlotDose[];
}

export interface Course {
  itemId: string;
  name: string;
  strength: string | null;
  firstDose: Date;
  endsAt: Date | null;
  days: number | null;
  dosesPerDay: number;
}

export interface Schedule {
  slots: ScheduleSlot[];
  asNeeded: ScheduleItem[];
  courses: Course[];
}

export const TIMING_LABEL: Record<MealTiming, string> = {
  before_meal: 'Before meal',
  after_meal: 'After meal',
  with_meal: 'With meal',
  empty_stomach: 'Empty stomach',
  bedtime: 'At bedtime',
  any: 'Any time',
};

const UNITS: Record<string, [string, string]> = {
  tablet: ['tablet', 'tablets'],
  capsule: ['capsule', 'capsules'],
  sachet: ['sachet', 'sachets'],
  injection: ['injection', 'injections'],
  inhaler: ['puff', 'puffs'],
  drops: ['dose of drops', 'doses of drops'],
};

function wrap(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function parseClock(value: string): number {
  const [h = '0', m = '0'] = value.split(':');
  return wrap(Number(h) * 60 + Number(m));
}

export function formatClock(minutes: number): string {
  const m = wrap(minutes);
  const hours = Math.floor(m / 60);
  const suffix = hours < 12 ? 'AM' : 'PM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(m % 60).padStart(2, '0')} ${suffix}`;
}

// "08:30:00" style, for the alarms.time_of_day column.
export function toTimeOfDay(minutes: number): string {
  const m = wrap(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`;
}

export function slotKey(minutes: number): string {
  const m = wrap(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`;
}

function mealFor(slot: DoseSlot, routine: Routine): number {
  if (slot === 'morning') return parseClock(routine.breakfast_time);
  if (slot === 'noon') return parseClock(routine.lunch_time);
  return parseClock(routine.dinner_time);
}

// Morning = breakfast, noon = lunch, night = dinner, shifted by the meal timing.
export function doseMinutes(slot: DoseSlot, timing: MealTiming, routine: Routine): number {
  const meal = mealFor(slot, routine);
  switch (timing) {
    case 'before_meal':
      return wrap(meal - 30);
    case 'with_meal':
      return meal;
    case 'empty_stomach':
      return wrap(meal - 45);
    case 'bedtime':
      // A bedtime medicine's night dose goes before sleep; any daytime doses follow their meal.
      return slot === 'night' ? wrap(parseClock(routine.sleep_time) - 30) : wrap(meal + 30);
    case 'after_meal':
    case 'any':
    default:
      return wrap(meal + 30);
  }
}

function fraction(amount: number): string {
  const whole = Math.floor(amount);
  const rest = amount - whole;
  if (Math.abs(rest - 0.5) < 0.01) return whole === 0 ? 'half' : `${whole}½`;
  return Number.isInteger(amount) ? String(amount) : String(Math.round(amount * 100) / 100);
}

export function amountLabel(amount: number, form: string | null): string {
  const [singular, plural] = UNITS[(form ?? '').toLowerCase()] ?? ['dose', 'doses'];
  if (Math.abs(amount - 0.5) < 0.01) return `half ${singular}`;
  return `${fraction(amount)} ${amount <= 1 ? singular : plural}`;
}

export function dateAt(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// The first of these daily times at or after `start`.
export function firstOccurrence(times: number[], start: Date): Date {
  const sorted = [...new Set(times)].sort((a, b) => a - b);
  for (let offset = 0; offset < 2; offset += 1) {
    const day = addDays(startOfDay(start), offset);
    for (const minutes of sorted) {
      const at = dateAt(day, minutes);
      if (at.getTime() >= start.getTime()) return at;
    }
  }
  return dateAt(addDays(startOfDay(start), 1), sorted[0] ?? 0);
}

// A course starts at the next dose time and runs for `days` full days from there.
export function courseWindow(
  times: number[],
  start: Date,
  days: number | null,
): { firstDose: Date; endsAt: Date | null } {
  const firstDose = firstOccurrence(times, start);
  return { firstDose, endsAt: days ? new Date(firstDose.getTime() + days * DAY_MS) : null };
}

export function buildSchedule(items: ScheduleItem[], routine: Routine, start: Date): Schedule {
  const bySlot = new Map<number, SlotDose[]>();
  const asNeeded: ScheduleItem[] = [];
  const courses: Course[] = [];

  for (const item of items) {
    if (item.as_needed) {
      asNeeded.push(item);
      continue;
    }
    const times: number[] = [];
    let perDay = 0;
    for (const slot of SLOTS) {
      const amount = Number(item[slot]);
      if (!(amount > 0)) continue;
      const minutes = doseMinutes(slot, item.timing, routine);
      times.push(minutes);
      perDay += 1;
      const dose: SlotDose = {
        itemId: item.id,
        name: item.medicine_name,
        strength: item.strength,
        form: item.form,
        slot,
        amount,
        amountLabel: amountLabel(amount, item.form),
        timing: item.timing,
        timingLabel: TIMING_LABEL[item.timing],
        doseNote: item.dose_note ?? null,
      };
      bySlot.set(minutes, [...(bySlot.get(minutes) ?? []), dose]);
    }
    if (times.length === 0) continue;
    const window = courseWindow(times, start, item.duration_days);
    courses.push({
      itemId: item.id,
      name: item.medicine_name,
      strength: item.strength,
      firstDose: window.firstDose,
      endsAt: window.endsAt,
      days: item.duration_days,
      dosesPerDay: perDay,
    });
  }

  const slots = [...bySlot.entries()]
    .sort(([a], [b]) => a - b)
    .map(([minutes, doses]) => ({
      key: slotKey(minutes),
      minutes,
      timeLabel: formatClock(minutes),
      dayPart: dayPartFor(Math.floor(minutes / 60)),
      doses,
    }));

  return { slots, asNeeded, courses };
}

export interface DoseEntry {
  id: string;
  minutes: number;
  firstDose: Date;
  endsAt: Date | null;
}

// Every dose time of every entry inside [from, to), respecting each course's start and end.
export function expandOccurrences<T extends DoseEntry>(
  entries: T[],
  from: Date,
  to: Date,
): { at: Date; entry: T }[] {
  const out: { at: Date; entry: T }[] = [];
  for (const entry of entries) {
    const begin = entry.firstDose > from ? entry.firstDose : from;
    for (let day = startOfDay(begin); day < to; day = addDays(day, 1)) {
      const at = dateAt(day, entry.minutes);
      if (at < from || at >= to || at < entry.firstDose) continue;
      if (entry.endsAt && at >= entry.endsAt) continue;
      out.push({ at, entry });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

// Groups occurrences that ring at the same moment into one alarm.
export function groupByTime<T extends DoseEntry>(
  occurrences: { at: Date; entry: T }[],
): { at: Date; entries: T[] }[] {
  const map = new Map<number, { at: Date; entries: T[] }>();
  for (const { at, entry } of occurrences) {
    const group = map.get(at.getTime()) ?? { at, entries: [] };
    group.entries.push(entry);
    map.set(at.getTime(), group);
  }
  return [...map.values()].sort((a, b) => a.at.getTime() - b.at.getTime());
}

// "Day N" counted in whole days since the first dose.
export function dayOfCourse(at: Date, firstDose: Date): number {
  return Math.floor((at.getTime() - firstDose.getTime()) / DAY_MS) + 1;
}
