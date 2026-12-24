import { describe, expect, it } from 'vitest';
import {
  BLOCK_TYPES,
  DAYS,
  PITCHES,
  SCHEDULE,
  isContinuation,
  joinsOf,
  sessionTime,
  sessionsOf,
  teamsOf,
  toMinutes,
  type ScheduleBlock,
} from './schedule';

/**
 * Rules for schedule.json. The file is edited by hand whenever the schedule changes, so these catch the
 * typos that would otherwise only show up as a wrong or broken schedule on the live site.
 */

const { blocks } = SCHEDULE;
const name = (b: ScheduleBlock) => `${b.day} ${b.start}–${b.end} ${b.pitch}${b.half ? ` ${b.half}` : ''} ${b.label}`;

describe('schedule.json', () => {
  it('uses known days, pitches, halves and types', () => {
    const days = DAYS.map((d) => d.id as string);
    const pitches = PITCHES.map((p) => p.id as string);
    const types = BLOCK_TYPES.map((t) => t.id as string);
    const bad = blocks.filter(
      (b) =>
        !days.includes(b.day) ||
        !pitches.includes(b.pitch) ||
        !types.includes(b.type) ||
        (b.half !== undefined && b.half !== 'links' && b.half !== 'rechts'),
    );
    expect(bad.map(name)).toEqual([]);
  });

  it('has times on a quarter hour, with the end after the start', () => {
    const quarter = (t: string) => /^([01]\d|2[0-3]):(00|15|30|45)$/.test(t);
    const bad = blocks.filter((b) => !quarter(b.start) || !quarter(b.end) || toMinutes(b.end) <= toMinutes(b.start));
    expect(bad.map(name)).toEqual([]);
  });

  it('gives every block a label and at least one team', () => {
    expect(blocks.filter((b) => !b.label.trim() || b.teams.length === 0 || b.teams.some((t) => !t.trim())).map(name)).toEqual([]);
  });

  it('never puts two blocks on the same half of a pitch at the same time', () => {
    const halves = (b: ScheduleBlock) => (b.half ? [b.half] : ['links', 'rechts']);
    const clashes: string[] = [];
    blocks.forEach((a, i) =>
      blocks.slice(i + 1).forEach((b) => {
        const sameSpot = a.day === b.day && a.pitch === b.pitch && halves(a).some((h) => halves(b).includes(h));
        const overlap = toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);
        if (sameSpot && overlap) clashes.push(`${name(a)} ↔ ${name(b)}`);
      }),
    );
    expect(clashes).toEqual([]);
  });

  it('has training on every weekday', () => {
    expect(DAYS.filter((d) => !blocks.some((b) => b.day === d.id)).map((d) => d.name)).toEqual([]);
  });
});

describe('schedule helpers', () => {
  const block = (o: Partial<ScheduleBlock>): ScheduleBlock => ({
    day: 'di',
    start: '18:00',
    end: '19:00',
    pitch: 'B',
    label: 'U10',
    type: 'ploeg',
    teams: ['U10'],
    ...o,
  });

  it('labels only the longer part of a session that changes width', () => {
    const whole = block({ end: '18:45' });
    const half = block({ start: '18:45', end: '19:15', half: 'rechts' });
    expect(isContinuation(whole, [whole, half])).toBe(false);
    expect(isContinuation(half, [whole, half])).toBe(true);
    expect(sessionTime(whole, [whole, half])).toEqual(['18:00', '19:15']);
  });

  it('joins the parts of a session: the narrow part covers the edge, the wide part squares the corner under it', () => {
    const whole = block({ end: '18:45' });
    const half = block({ start: '18:45', end: '19:15', half: 'rechts' });
    expect(joinsOf(half, [whole, half])).toEqual([{ edge: 'top', covers: true, side: 'rechts' }]);
    expect(joinsOf(whole, [whole, half])).toEqual([{ edge: 'bottom', covers: false, side: 'rechts' }]);
    expect(joinsOf(block({ day: 'ma' }), [whole, half])).toEqual([]);
  });

  it('merges the parts of a session in a team list', () => {
    const whole = block({ end: '18:45' });
    const half = block({ start: '18:45', end: '19:15', half: 'rechts' });
    expect(sessionsOf([half, whole], 'U10')).toEqual([{ ...whole, end: '19:15', half: undefined }]);
  });

  it('orders teams by age, then Dames, Heren and Keepers', () => {
    const teams = ['Keepers', 'U13', 'Heren', 'MU13', 'U5-U6', 'Dames', 'U9'].map((t) => block({ teams: [t] }));
    expect(teamsOf(teams)).toEqual(['U5-U6', 'U9', 'U13', 'MU13', 'Dames', 'Heren', 'Keepers']);
  });

  it('lists the U13 sessions of the real schedule through the week', () => {
    expect(sessionsOf(blocks, 'U13').map((b) => `${b.day} ${b.start} ${b.label}`)).toEqual([
      'ma 18:00 U13 Man City - United',
      'di 18:45 Keeperstraining U13 - U15 - U17',
      'wo 19:00 Keeperstraining U10 - U13',
      'do 17:30 U13 Man City - United',
    ]);
  });
});
