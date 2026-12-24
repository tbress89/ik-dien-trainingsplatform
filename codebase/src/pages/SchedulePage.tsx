import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ChevronDownIcon } from '../components/icons';
import {
  BLOCK_TYPES,
  DAYS,
  PITCHES,
  SCHEDULE,
  blocksOfDay,
  dayRange,
  formatTime,
  isContinuation,
  joinsOf,
  placeLabel,
  sessionTime,
  sessionsOf,
  teamsOf,
  toMinutes,
  type ScheduleBlock,
} from '../data/schedule';

/** The team picked on this device, so a coach sees their own team the next time too. */
const TEAM_KEY = 'ikdien:schema-ploeg';
const ALL = '';
const TEAMS = teamsOf(SCHEDULE.blocks);

function readTeam(): string {
  try {
    const team = localStorage.getItem(TEAM_KEY) ?? ALL;
    return TEAMS.includes(team) ? team : ALL;
  } catch {
    return ALL;
  }
}

function saveTeam(team: string) {
  try {
    if (team) localStorage.setItem(TEAM_KEY, team);
    else localStorage.removeItem(TEAM_KEY);
  } catch {
    // Private mode or storage switched off: the choice then lasts for this visit only.
  }
}

/**
 * Classes that join a block to the other part of its session: the narrower part loses its border and rounded
 * corners on the shared edge and overlaps the wider part's border; the wider part squares the corners under it.
 */
function joinClasses(b: ScheduleBlock, blocks: ScheduleBlock[]): string {
  return joinsOf(b, blocks)
    .flatMap((j) => {
      if (j.covers) return [`join-${j.edge}`];
      const corners = j.side === 'both' ? ['l', 'r'] : [j.side === 'links' ? 'l' : 'r'];
      return corners.map((c) => `square-${j.edge === 'top' ? 't' : 'b'}${c}`);
    })
    .map((c) => ` ${c}`)
    .join('');
}

const TYPE_NAME = Object.fromEntries(BLOCK_TYPES.map((t) => [t.id, t.name]));
const QUARTER = 15;

/** Grid columns: time, A left, A right, gap, B left, B right. */
function columnOf(b: ScheduleBlock): string {
  const first = b.pitch === 'A' ? 2 : 5;
  if (!b.half) return `${first} / ${first + 2}`;
  const col = b.half === 'links' ? first : first + 1;
  return `${col} / ${col + 1}`;
}

/** Desktop: one day as a time grid in quarter hours, with the A- and B-veld (and their halves) as columns. */
function DayGrid({ day, team }: { day: (typeof DAYS)[number]; team: string }) {
  const blocks = blocksOfDay(SCHEDULE.blocks, day.id);
  const range = dayRange(blocks);
  if (!range) return null;
  const [from, to] = range;
  const rows = (to - from) / QUARTER;
  const row = (time: string) => (toMinutes(time) - from) / QUARTER + 1;

  return (
    <section className="schedule-day" aria-labelledby={`schema-${day.id}`}>
      <div className="schedule-day-head">
        <h2 id={`schema-${day.id}`}>{day.name}</h2>
        {PITCHES.map((p) => (
          <span key={p.id} className={`schedule-pitch schedule-pitch-${p.id}`}>
            {p.name}
          </span>
        ))}
      </div>
      <div className="schedule-grid" style={{ gridTemplateRows: `repeat(${rows}, var(--schedule-row))` }}>
        {Array.from({ length: rows }, (_, q) => {
          const minute = from + q * QUARTER;
          const place: CSSProperties = { gridRow: `${q + 1} / ${q + 2}` };
          const cls = `schedule-line${minute % 60 === 0 ? ' hour' : ''}`;
          return [
            <span key={`t${q}`} className="schedule-time" style={place} aria-hidden="true">
              {minute % 30 === 0 ? formatTime(minute) : ''}
            </span>,
            <span key={`a${q}`} className={cls} style={{ ...place, gridColumn: '2 / 4' }} aria-hidden="true" />,
            <span key={`b${q}`} className={cls} style={{ ...place, gridColumn: '5 / 7' }} aria-hidden="true" />,
          ];
        })}
        {blocks.map((b) => {
          const continuation = isContinuation(b, blocks);
          const hit = !team || b.teams.includes(team);
          const tall = row(b.end) - row(b.start) >= 2;
          const [start, end] = sessionTime(b, blocks);
          return (
            <div
              key={`${b.start}-${b.pitch}-${b.half ?? ''}-${b.label}`}
              className={`schedule-block type-${b.type}${joinClasses(b, blocks)}${team ? (hit ? ' hit' : ' dim') : ''}`}
              style={{ gridRow: `${row(b.start)} / ${row(b.end)}`, gridColumn: columnOf(b) }}
              aria-hidden={continuation || undefined}
            >
              {!continuation && (
                <>
                  <span className="schedule-block-label" title={b.label}>
                    {b.label}
                    <span className="visually-hidden">
                      {`, ${start} tot ${end}, ${placeLabel(b)}, ${TYPE_NAME[b.type]}`}
                    </span>
                  </span>
                  {tall && (
                    <span className="schedule-block-time" aria-hidden="true">
                      {start} – {end}
                    </span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SessionCard({ b, day }: { b: ScheduleBlock; day: (typeof DAYS)[number] }) {
  return (
    <article className="schedule-card">
      <span className="schedule-card-day" aria-hidden="true">
        {day.short}
      </span>
      <span className="schedule-card-body">
        <span className="schedule-card-top">
          <span className="schedule-card-dayname">{day.name}</span>
          <span className={`schedule-chip type-${b.type}`}>{TYPE_NAME[b.type]}</span>
        </span>
        <strong className="schedule-card-time">
          {b.start} – {b.end}
        </strong>
        <span className="schedule-card-place">
          {b.label} · <span className="nowrap">{placeLabel(b)}</span>
        </span>
      </span>
    </article>
  );
}

/** Phone: the picked team's sessions as cards, or with no team picked, every session per day as a list. */
function ScheduleList({ team }: { team: string }) {
  if (team) {
    const sessions = sessionsOf(SCHEDULE.blocks, team);
    return (
      <section className="schedule-list" aria-label={`Trainingen van ${team}`}>
        <h2 className="schedule-list-title">Trainingen van {team}</h2>
        {sessions.map((b) => (
          <SessionCard key={`${b.day}-${b.start}-${b.label}`} b={b} day={DAYS.find((d) => d.id === b.day)!} />
        ))}
      </section>
    );
  }
  return (
    <div className="schedule-list">
      {DAYS.map((day) => {
        const blocks = blocksOfDay(SCHEDULE.blocks, day.id)
          .filter((b, _, all) => !isContinuation(b, all))
          .sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || a.pitch.localeCompare(b.pitch));
        return (
          <section key={day.id} aria-labelledby={`lijst-${day.id}`} className="schedule-list-day">
            <h2 id={`lijst-${day.id}`} className="schedule-list-title">
              {day.name}
            </h2>
            <ul>
              {blocks.map((b) => (
                <li key={`${b.start}-${b.pitch}-${b.half ?? ''}-${b.label}`} className={`schedule-row type-${b.type}`}>
                  <span className="schedule-row-time">{sessionTime(b, SCHEDULE.blocks).join(' – ')}</span>
                  <span className="schedule-row-label">{b.label}</span>
                  <span className="schedule-row-place">{placeLabel(b)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function SchedulePage() {
  const [team, setTeam] = useState(readTeam);
  useEffect(() => saveTeam(team), [team]);
  const days = useMemo(() => DAYS.filter((d) => blocksOfDay(SCHEDULE.blocks, d.id).length > 0), []);

  return (
    <main className="schedule">
      <div className="schedule-head">
        <h1 className="page-title">Trainingsschema</h1>
        <p className="schedule-sub">Seizoen {SCHEDULE.season} · elke week dezelfde trainingsmomenten, per dag en per veld</p>
      </div>

      <div className="schedule-controls">
        <label className="schedule-team">
          <span>Toon ploeg</span>
          <span className="schedule-select">
            <select value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value={ALL}>Alle ploegen</option>
              {TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={16} className="schedule-select-arrow" />
          </span>
        </label>
        <ul className="schedule-legend" aria-label="Legende">
          {BLOCK_TYPES.map((t) => (
            <li key={t.id}>
              <span className={`schedule-swatch type-${t.id}`} aria-hidden="true" />
              {t.name}
            </li>
          ))}
        </ul>
      </div>

      <div className="schedule-week">
        {days.map((d) => (
          <DayGrid key={d.id} day={d} team={team} />
        ))}
      </div>
      <ScheduleList team={team} />
    </main>
  );
}
