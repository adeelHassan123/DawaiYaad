import { describe, expect, it } from '@jest/globals';

import {
  amountLabel,
  buildSchedule,
  dayOfCourse,
  doseMinutes,
  expandOccurrences,
  formatClock,
  groupByTime,
  type DoseEntry,
  type Routine,
  type Schedule,
  type ScheduleItem,
} from '../scheduleParser';

const routine: Routine = {
  breakfast_time: '08:00:00',
  lunch_time: '13:30:00',
  dinner_time: '20:30:00',
  sleep_time: '23:00:00',
};

function item(overrides: Partial<ScheduleItem>): ScheduleItem {
  return {
    id: overrides.id ?? 'item',
    medicine_name: 'Panadol',
    strength: '500mg',
    form: 'tablet',
    morning: 0,
    noon: 0,
    night: 0,
    timing: 'after_meal',
    duration_days: 3,
    as_needed: false,
    ...overrides,
  };
}

// 10 Jan 2026, local time.
function at(day: number, hour: number, minute = 0): Date {
  return new Date(2026, 0, day, hour, minute);
}

function entriesOf(schedule: Schedule): (DoseEntry & { itemId: string })[] {
  return schedule.slots.flatMap((slot) =>
    slot.doses.map((dose) => {
      const course = schedule.courses.find((c) => c.itemId === dose.itemId);
      if (!course) throw new Error('missing course');
      return {
        id: `${dose.itemId}-${slot.key}`,
        itemId: dose.itemId,
        minutes: slot.minutes,
        firstDose: course.firstDose,
        endsAt: course.endsAt,
      };
    }),
  );
}

function times(schedule: Schedule): string[] {
  return schedule.slots.map((s) => s.timeLabel);
}

describe('doseMinutes', () => {
  it('places doses around the matching meal', () => {
    expect(formatClock(doseMinutes('morning', 'before_meal', routine))).toBe('7:30 AM');
    expect(formatClock(doseMinutes('noon', 'with_meal', routine))).toBe('1:30 PM');
    expect(formatClock(doseMinutes('night', 'after_meal', routine))).toBe('9:00 PM');
    expect(formatClock(doseMinutes('night', 'any', routine))).toBe('9:00 PM');
  });

  it('puts empty-stomach doses 45 minutes before the meal', () => {
    expect(formatClock(doseMinutes('morning', 'empty_stomach', routine))).toBe('7:15 AM');
    expect(formatClock(doseMinutes('night', 'empty_stomach', routine))).toBe('7:45 PM');
  });
});

describe('buildSchedule', () => {
  it('handles 1+0+1 after meals', () => {
    const schedule = buildSchedule([item({ morning: 1, night: 1 })], routine, at(10, 7));
    expect(times(schedule)).toEqual(['8:30 AM', '9:00 PM']);
    expect(schedule.slots[0].doses[0].amountLabel).toBe('1 tablet');
  });

  it('handles 1+1+1 after meals', () => {
    const schedule = buildSchedule([item({ morning: 1, noon: 1, night: 1 })], routine, at(10, 7));
    expect(times(schedule)).toEqual(['8:30 AM', '2:00 PM', '9:00 PM']);
  });

  it('handles 1+0+0 on an empty stomach for 14 days', () => {
    const schedule = buildSchedule(
      [item({ medicine_name: 'Risek', form: 'capsule', morning: 1, timing: 'empty_stomach', duration_days: 14 })],
      routine,
      at(10, 7),
    );
    expect(times(schedule)).toEqual(['7:15 AM']);
    const doses = expandOccurrences(entriesOf(schedule), at(10, 0), at(30, 0));
    expect(doses).toHaveLength(14);
    expect(doses[0].at).toEqual(at(10, 7, 15));
    expect(doses[13].at).toEqual(at(23, 7, 15));
  });

  it('puts a bedtime night dose 30 minutes before sleep', () => {
    const schedule = buildSchedule([item({ night: 1, timing: 'bedtime' })], routine, at(10, 7));
    expect(times(schedule)).toEqual(['10:30 PM']);
  });

  it('labels half and one-and-a-half doses', () => {
    const schedule = buildSchedule([item({ morning: 0.5, night: 1.5 })], routine, at(10, 7));
    expect(schedule.slots[0].doses[0].amountLabel).toBe('half tablet');
    expect(schedule.slots[1].doses[0].amountLabel).toBe('1½ tablets');
    expect(amountLabel(2, 'capsule')).toBe('2 capsules');
    expect(amountLabel(1, 'syrup')).toBe('1 dose');
  });

  it('gives "when needed" medicines no alarm', () => {
    const schedule = buildSchedule(
      [item({ id: 'sos', morning: 1, as_needed: true }), item({ id: 'daily', morning: 1 })],
      routine,
      at(10, 7),
    );
    expect(schedule.asNeeded.map((i) => i.id)).toEqual(['sos']);
    expect(schedule.slots).toHaveLength(1);
    expect(schedule.slots[0].doses.map((d) => d.itemId)).toEqual(['daily']);
  });

  it('groups medicines due at the same time into one slot', () => {
    const schedule = buildSchedule(
      [item({ id: 'a', morning: 1, night: 1 }), item({ id: 'b', morning: 1 })],
      routine,
      at(10, 7),
    );
    expect(schedule.slots[0].timeLabel).toBe('8:30 AM');
    expect(schedule.slots[0].doses.map((d) => d.itemId)).toEqual(['a', 'b']);
  });

  it('ends each medicine after its own duration', () => {
    const schedule = buildSchedule(
      [
        item({ id: 'augmentin', morning: 1, noon: 1, night: 1, duration_days: 5 }),
        item({ id: 'panadol', morning: 1, night: 1, duration_days: 3 }),
      ],
      routine,
      at(10, 7),
    );
    const doses = expandOccurrences(entriesOf(schedule), at(10, 0), at(20, 0));
    const count = (id: string) => doses.filter((d) => d.entry.itemId === id).length;
    expect(count('augmentin')).toBe(15);
    expect(count('panadol')).toBe(6);

    const grouped = groupByTime(doses);
    expect(grouped[0].entries.map((e) => e.itemId).sort()).toEqual(['augmentin', 'panadol']);
  });

  it('starts at the next slot when set up late in the day', () => {
    const schedule = buildSchedule([item({ morning: 1, night: 1, duration_days: 1 })], routine, at(10, 22));
    const course = schedule.courses[0];
    expect(course.firstDose).toEqual(at(11, 8, 30));
    const doses = expandOccurrences(entriesOf(schedule), at(10, 0), at(15, 0));
    expect(doses.map((d) => d.at)).toEqual([at(11, 8, 30), at(11, 21, 0)]);
  });

  it('starts tonight when set up between doses', () => {
    const schedule = buildSchedule([item({ morning: 1, night: 1, duration_days: 3 })], routine, at(10, 10));
    expect(schedule.courses[0].firstDose).toEqual(at(10, 21, 0));
    const doses = expandOccurrences(entriesOf(schedule), at(10, 0), at(20, 0));
    expect(doses).toHaveLength(6);
    expect(dayOfCourse(doses[5].at, schedule.courses[0].firstDose)).toBe(3);
  });

  it('keeps ongoing medicines without a duration running', () => {
    const schedule = buildSchedule([item({ night: 1, duration_days: null })], routine, at(10, 7));
    expect(schedule.courses[0].endsAt).toBeNull();
    expect(expandOccurrences(entriesOf(schedule), at(10, 0), at(17, 0))).toHaveLength(7);
  });
});
