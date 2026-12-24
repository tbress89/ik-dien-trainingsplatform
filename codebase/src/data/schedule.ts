import data from './schedule.json';

/**
 * The club's weekly training schedule ("Schema"), the same every week of the season. It replaces the Excel
 * file that used to be mailed around: edit schedule.json and deploy, and the /schema page is up to date.
 *
 * Each block is one session on one pitch (A-veld or B-veld), on the whole pitch or on one half, in quarter
 * hours. A session that changes width halfway (whole pitch, then one half) is two blocks with the same label;
 * the page draws them as one shape and labels only the longer part. schedule.test.ts checks the file.
 */

export type DayId = 'ma' | 'di' | 'wo' | 'do' | 'vr';
export type PitchId = 'A' | 'B';
export type Half = 'links' | 'rechts';
export type BlockType = 'reeks' | 'ploeg' | 'keepers' | 'wedstrijd';

export interface ScheduleBlock {
  day: DayId;
  /** "HH:MM", on a quarter hour. */
  start: string;
  end: string;
  pitch: PitchId;
  /** Left out when the block takes the whole pitch. */
  half?: Half;
  label: string;
  type: BlockType;
  /** Who it's for, as the team picker lists them: "U13", "MU13", "Dames", "Heren", "Keepers"… */
  teams: string[];
}

export interface Schedule {
  season: string;
  /** The document the data was first taken from. */
  source: string;
  blocks: ScheduleBlock[];
}

export const SCHEDULE = data as Schedule;

export const DAYS: { id: DayId; name: string; short: string }[] = [
  { id: 'ma', name: 'Maandag', short: 'Ma' },
  { id: 'di', name: 'Dinsdag', short: 'Di' },
  { id: 'wo', name: 'Woensdag', short: 'Wo' },
  { id: 'do', name: 'Donderdag', short: 'Do' },
  { id: 'vr', name: 'Vrijdag', short: 'Vr' },
];

export const PITCHES: { id: PitchId; name: string }[] = [
  { id: 'A', name: 'A-veld' },
  { id: 'B', name: 'B-veld' },
];

export const BLOCK_TYPES: { id: BlockType; name: string }[] = [
  { id: 'reeks', name: 'Reekstraining' },
  { id: 'ploeg', name: 'Ploegtraining' },
  { id: 'keepers', name: 'Keeperstraining' },
  { id: 'wedstrijd', name: 'Wedstrijd' },
];

/** "18:45" → 1125. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** 1125 → "18:45". */
export function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "A-veld", or "A-veld, linkerhelft" for a block on one half. */
export function placeLabel(block: ScheduleBlock): string {
  const pitch = `${block.pitch}-veld`;
  return block.half ? `${pitch}, ${block.half === 'links' ? 'linker' : 'rechter'}helft` : pitch;
}

export const blocksOfDay = (blocks: ScheduleBlock[], day: DayId) => blocks.filter((b) => b.day === day);

/** First start and last end of a day's blocks, in minutes; null for a day without training. */
export function dayRange(blocks: ScheduleBlock[]): [number, number] | null {
  if (blocks.length === 0) return null;
  return [Math.min(...blocks.map((b) => toMinutes(b.start))), Math.max(...blocks.map((b) => toMinutes(b.end)))];
}

const length = (b: ScheduleBlock) => toMinutes(b.end) - toMinutes(b.start);

/**
 * True for the shorter part of a session that changes width: a block on the same day and pitch with the same
 * label that touches it in time and is longer. The page leaves its label out, so the two read as one shape.
 */
export function isContinuation(block: ScheduleBlock, blocks: ScheduleBlock[]): boolean {
  return blocks.some(
    (o) =>
      o !== block &&
      o.day === block.day &&
      o.pitch === block.pitch &&
      o.label === block.label &&
      (o.end === block.start || o.start === block.end) &&
      (length(o) > length(block) || (length(o) === length(block) && toMinutes(o.start) < toMinutes(block.start))),
  );
}

/** Start and end of the whole session a block belongs to, following its parts that change width. */
export function sessionTime(block: ScheduleBlock, blocks: ScheduleBlock[]): [string, string] {
  const parts = blocks.filter((o) => o.day === block.day && o.pitch === block.pitch && o.label === block.label);
  let [start, end] = [block.start, block.end];
  for (let grew = true; grew; ) {
    grew = false;
    for (const o of parts) {
      if (o.end === start) [start, grew] = [o.start, true];
      if (o.start === end) [end, grew] = [o.end, true];
    }
  }
  return [start, end];
}

/** Where a block meets another part of its session, so the grid can draw the two as one shape. */
export interface Join {
  /** The edge of this block that meets the other part. */
  edge: 'top' | 'bottom';
  /** True when this block is the narrower (or, at equal width, shorter) part: it covers the other's edge. */
  covers: boolean;
  /** For the part that's covered: which corners of that edge lie under the narrower part. */
  side: Half | 'both';
}

export function joinsOf(block: ScheduleBlock, blocks: ScheduleBlock[]): Join[] {
  const width = (b: ScheduleBlock) => (b.half ? 1 : 2);
  return blocks
    .filter((o) => o !== block && o.day === block.day && o.pitch === block.pitch && o.label === block.label)
    .flatMap((o): Join[] => {
      const edge = o.end === block.start ? 'top' : o.start === block.end ? 'bottom' : null;
      if (!edge) return [];
      const covers =
        width(block) < width(o) || (width(block) === width(o) && length(block) < length(o)) || (width(block) === width(o) && length(block) === length(o) && edge === 'top');
      const narrow = covers ? block : o;
      return [{ edge, covers, side: width(block) === width(o) ? 'both' : (narrow.half ?? 'both') }];
    });
}

/** Sort key for team names: youth by age (MU13 right after U13), then Dames, Heren and Keepers. */
function teamRank(team: string): number {
  const youth = /^(M)?U(\d+)/.exec(team);
  if (youth) return Number(youth[2]) + (youth[1] ? 0.5 : 0);
  return 100 + ['Dames', 'Heren', 'Keepers'].indexOf(team);
}

/** Every team in the schedule, in the order the team picker shows them. */
export function teamsOf(blocks: ScheduleBlock[]): string[] {
  return [...new Set(blocks.flatMap((b) => b.teams))].sort((a, b) => teamRank(a) - teamRank(b) || a.localeCompare(b));
}

/**
 * A team's sessions through the week, in day and time order. The two parts of a session that changes width
 * come back as one, from the first start to the last end, on the whole pitch.
 */
export function sessionsOf(blocks: ScheduleBlock[], team: string): ScheduleBlock[] {
  const own = blocks.filter((b) => b.teams.includes(team));
  const merged: ScheduleBlock[] = [];
  for (const day of DAYS) {
    for (const b of own.filter((x) => x.day === day.id).sort((x, y) => toMinutes(x.start) - toMinutes(y.start))) {
      const prev = merged[merged.length - 1];
      if (prev && prev.day === b.day && prev.pitch === b.pitch && prev.label === b.label && prev.end === b.start) {
        merged[merged.length - 1] = { ...prev, end: b.end, half: prev.half === b.half ? prev.half : undefined };
      } else merged.push(b);
    }
  }
  return merged;
}
