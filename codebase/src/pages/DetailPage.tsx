import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BodyDemo } from '../components/BodyDemo';
import { FeedbackForm } from '../components/FeedbackForm';
import { Pitch, QUEUE_VARIANTS } from '../components/Pitch';
import { PitchAnimation } from '../components/PitchAnimation';
import { VideoEmbed } from '../components/VideoEmbed';
import { useAnimations, useExerciseDetails } from '../components/useExerciseData';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  BookmarkIcon,
  CheckIcon,
  DifficultyBars,
  FieldIcon,
  PlayIcon,
  PlusIcon,
  StopIcon,
} from '../components/icons';
import {
  DIFFICULTY,
  EXERCISE_BY_ID,
  INTENSITY,
  TYPE_COLOR,
  type ExerciseDetail,
} from '../data/exercises';
import { BLOCKS, clampMinutes, formatTrainingDate, trainingPath, useTraining } from '../data/training';
import { countUsage } from '../data/usage';
import { TRAINING_BUILDER } from '../features';

export function DetailPage() {
  const { id = '' } = useParams();
  const e = EXERCISE_BY_ID[id];
  const { favs, toggleFav, addExercise, date, team, draftId } = useTraining();
  const { details, failed } = useExerciseDetails();
  const animations = useAnimations();
  const d: ExerciseDetail | undefined = details?.[id];

  const versions = d?.versions ?? [];
  const [versionIdx, setVersionIdx] = useState(0);
  const version = versions[versionIdx];
  // The first version is the exercise itself, so it uses the exercise's own diagram stages.
  const diagramSteps = (versionIdx === 0 ? d?.diagramSteps : version?.diagramSteps) ?? [];
  const hasStepToggle = diagramSteps.length >= 2;
  // Open on the second stage when there are three or more (the first one only shows the setup).
  const defaultStep = Math.min(1, diagramSteps.length - 1);
  const [step, setStep] = useState(defaultStep);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState('');
  const onBeat = useCallback((label: string) => setBeat(label), []);
  const [block, setBlock] = useState(1);
  const [min, setMin] = useState(e?.min ?? 15);
  const [added, setAdded] = useState<string | null>(null);

  // Reset local state when navigating between exercises.
  useEffect(() => {
    setVersionIdx(0);
    setPlaying(false);
    setBlock(1);
    setMin(e?.min ?? 15);
    setAdded(null);
    window.scrollTo(0, 0);
  }, [id, e?.min]);

  // Anonymous view count per exercise (see data/usage.ts).
  useEffect(() => {
    if (e) countUsage('oefening', e.id);
  }, [e]);

  // Each exercise and version opens on its default diagram stage.
  useEffect(() => setStep(defaultStep), [id, versionIdx, defaultStep]);

  if (!e) {
    return (
      <div className="not-found">
        <span className="empty-title">Oefening niet gevonden</span>
        <Link to="/" className="btn btn-primary">
          Terug naar oefeningen
        </Link>
      </div>
    );
  }

  const fav = favs.includes(e.id);
  const hint = hasStepToggle ? diagramSteps[step]?.[1] : diagramSteps[0]?.[1];
  const variant = version?.variant ?? e.variant;
  const animation = animations?.pitch[variant];
  const demo = animations?.demos[variant];

  const pickVersion = (i: number) => {
    setVersionIdx(i);
    setPlaying(false);
  };
  const showDemo = !!demo && playing;

  const add = () => {
    addExercise(BLOCKS[block].id, e.id, min);
    setAdded(`${min} min toegevoegd aan ${BLOCKS[block].name}`);
  };

  return (
    <div className="detail">
      <div className="detail-head">
        <nav aria-label="Kruimelpad" className="breadcrumb">
          <Link to="/">
            <ArrowLeftIcon />
            Oefeningen
          </Link>
          <span aria-hidden="true">/</span>
          <span>{e.type}</span>
          <span aria-hidden="true">/</span>
          <span className="current">{e.title}</span>
        </nav>

        <div className="detail-hero">
          <div className="detail-hero-text">
            <div className="tag-row">
              <span className="tag tag-type">
                <span className="dot" style={{ background: TYPE_COLOR[e.type] }} />
                {e.type}
              </span>
              <span className="tag tag-phase">{e.phase}</span>
            </div>
            <h1 className="detail-title">{e.title}</h1>
            {d ? (
              <p className="detail-summary">{d.summary}</p>
            ) : failed ? (
              <p className="detail-summary detail-load-error" role="alert">
                De beschrijving kon niet geladen worden.{' '}
                {/* A failed module import stays failed until the page reloads (usually a new deploy replaced the file). */}
                <button type="button" className="btn-link" onClick={() => window.location.reload()}>
                  Pagina herladen
                </button>
              </p>
            ) : (
              <div className="detail-summary" aria-busy="true" aria-label="Beschrijving laden">
                <span className="skeleton" style={{ width: '92%' }} />
                <span className="skeleton" style={{ width: '64%' }} />
              </div>
            )}
          </div>
          <div className="actions" style={{ flexShrink: 0 }}>
            <button type="button" className="btn" onClick={() => toggleFav(e.id)} aria-pressed={fav}>
              <BookmarkIcon filled={fav} />
              {fav ? 'Bewaard' : 'Bewaren'}
            </button>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-col">
          <figure className="diagram">
            {versions.length > 1 && (
              <div className="diagram-versions">
                <div role="group" aria-label="Variant" className="version-tabs">
                  {versions.map((v, i) => (
                    <button key={v.name} type="button" aria-pressed={versionIdx === i} onClick={() => pickVersion(i)}>
                      <span className="version-num">{i + 1}</span>
                      {v.name}
                    </button>
                  ))}
                </div>
                {version && (
                  <p className="version-text">
                    <strong>
                      Variant {versionIdx + 1} · {version.name}.
                    </strong>{' '}
                    {version.text}
                  </p>
                )}
              </div>
            )}
            {/* Above the drawing rather than on top of it, so it never covers players or cones. */}
            <div className="diagram-toolbar">
              {(animation || demo) && (
                <button type="button" className="btn diagram-play" aria-pressed={playing} onClick={() => setPlaying((p) => !p)}>
                  {playing ? <StopIcon size={14} /> : <PlayIcon size={14} />}
                  {playing ? 'Stoppen' : 'Afspelen'}
                </button>
              )}
              {hasStepToggle && !playing && (
                <div role="group" aria-label="Fase in de oefening" className="segmented diagram-steps">
                  {diagramSteps.map(([label], i) => (
                    <button key={`${i}-${label}`} type="button" aria-pressed={step === i} onClick={() => setStep(i)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <span className="diagram-size">
                <FieldIcon size={14} />
                {e.field}
              </span>
            </div>
            <div className="diagram-canvas">
              {demo && playing ? (
                <BodyDemo def={demo} onBeat={onBeat} />
              ) : animation && playing ? (
                <PitchAnimation key={variant} variant={variant} def={animation} onBeat={onBeat} />
              ) : (
                <Pitch variant={variant} step={hasStepToggle && step < diagramSteps.length - 1 ? step : undefined} />
              )}
            </div>
            <figcaption>
              <span>
                <span className="legend-dot" style={{ background: 'var(--purple)', boxShadow: '0 0 0 1px #C7B6EF' }} />
                {showDemo ? 'Speler' : 'Ploeg in B+'}
              </span>
              <span>
                <span className="legend-dot" style={{ background: '#F2A541', boxShadow: '0 0 0 1px #F2D2A0' }} />
                {showDemo ? 'Partner' : 'Ploeg in B−'}
              </span>
              {!showDemo && (
                <>
                  <span>
                    <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden="true">
                      <line x1="0" y1="5" x2="22" y2="5" strokeWidth="1.6" strokeDasharray="4 3" style={{ stroke: 'var(--pitch-ink)' }} />
                      <path d="M21 1l6 4-6 4z" style={{ fill: 'var(--pitch-ink)' }} />
                    </svg>
                    Pass
                  </span>
                  <span>
                    <svg width="28" height="10" viewBox="0 0 28 10" aria-hidden="true">
                      <line x1="0" y1="5" x2="22" y2="5" stroke="#5B2BC4" strokeWidth="2" />
                      <path d="M21 1l6 4-6 4z" fill="#5B2BC4" />
                    </svg>
                    Loopactie
                  </span>
                  <span>
                    <span style={{ width: 18, height: 10, border: '1.5px solid var(--pitch-ink)', background: '#fff' }} />
                    Doeltje
                  </span>
                  {QUEUE_VARIANTS.has(variant) && (
                    <span>
                      <span className="legend-dot" style={{ background: '#fff', border: '1.5px dashed var(--purple)' }} />
                      Wachtrij
                    </span>
                  )}
                </>
              )}
              {playing && beat ? (
                <span className="diagram-hint diagram-beat">{beat}</span>
              ) : (
                hint && <span className="diagram-hint">{hint}</span>
              )}
            </figcaption>
          </figure>

          {d ? (
            <>
              {d.source && <VideoEmbed source={d.source} start={version?.videoStart} />}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 className="section-title">Verloop</h2>
                <ol className="steps">
                  {d.steps.map((s, i) => (
                    <li key={s.title}>
                      <span className="step-num">{i + 1}</span>
                      <span>
                        <strong>{s.title}</strong> {s.text}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 className="section-title">Variaties</h2>
                <div className="variations">
                  <div className="variation easier">
                    <span className="variation-label">
                      <ArrowDownIcon />
                      Makkelijker
                    </span>
                    <span className="variation-text">{d.easier}</span>
                  </div>
                  <div className="variation harder">
                    <span className="variation-label">
                      <ArrowUpIcon />
                      Moeilijker
                    </span>
                    <span className="variation-text">{d.harder}</span>
                  </div>
                </div>
              </section>
            </>
          ) : (
            !failed && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-busy="true" aria-label="Verloop laden">
                <h2 className="section-title">Verloop</h2>
                {[88, 95, 80, 70].map((w) => (
                  <span key={w} className="skeleton skeleton-row" style={{ width: `${w}%` }} />
                ))}
              </section>
            )
          )}
        </div>

        <aside className="detail-aside">
          <section aria-label="Kerngegevens" className="stats">
            <div className="stat">
              <span className="eyebrow">Duur</span>
              <span className="stat-value">{e.min} min</span>
            </div>
            <div className="stat">
              <span className="eyebrow">Spelers</span>
              <span className="stat-value">
                {e.players} {e.playersDetail && <small>{e.playersDetail}</small>}
              </span>
            </div>
            <div className="stat">
              <span className="eyebrow">Leeftijd</span>
              <span className="stat-value">{e.ageLabel}</span>
            </div>
            <div className="stat" style={{ gap: 8 }}>
              <span className="eyebrow">Moeilijkheid</span>
              <span className="stat-row">
                <DifficultyBars level={e.diff} width={6} base={4} step={6} />
                <span className="stat-value" style={{ fontSize: 26 }}>
                  {DIFFICULTY[e.diff]}
                </span>
              </span>
            </div>
            <div className="stat wide">
              <div className="stat-head">
                <span className="eyebrow">Intensiteit</span>
                <strong>{INTENSITY[e.intensity]}</strong>
              </div>
              <div className="intensity" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span
                    key={n}
                    style={{
                      background: n <= e.intensity ? 'var(--purple)' : 'var(--line-strong)',
                    }}
                  />
                ))}
              </div>
            </div>
          </section>

          {TRAINING_BUILDER ? (
            <section className="add-panel">
              <span className="panel-title" style={{ letterSpacing: '0.02em' }}>
                Toevoegen aan training
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="add-panel-sub">
                  Training van {formatTrainingDate(date)}
                  {team && ` · ${team}`}
                </span>
                <div role="group" aria-label="Blok" className="segmented">
                  {BLOCKS.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-pressed={block === i}
                      onClick={() => {
                        setBlock(i);
                        setAdded(null);
                      }}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="add-panel-row">
                <div className="dark-stepper">
                  <button
                    type="button"
                    aria-label="5 minuten korter"
                    onClick={() => {
                      setMin((m) => clampMinutes(m - 5));
                      setAdded(null);
                    }}
                  >
                    −
                  </button>
                  <span>{min} min</span>
                  <button
                    type="button"
                    aria-label="5 minuten langer"
                    onClick={() => {
                      setMin((m) => clampMinutes(m + 5));
                      setAdded(null);
                    }}
                  >
                    +
                  </button>
                </div>
                <button type="button" className="add-panel-submit" onClick={add}>
                  <PlusIcon size={16} />
                  Toevoegen
                </button>
              </div>
              {added && (
                <div role="status" className="add-panel-status">
                  <span>
                    <CheckIcon size={18} />
                    {added}
                  </span>
                  <Link to={trainingPath(draftId)}>Bekijk training</Link>
                </div>
              )}
            </section>
          ) : (
            <section className="add-panel">
              <span className="panel-title" style={{ letterSpacing: '0.02em' }}>
                Toevoegen aan training
              </span>
              <span className="add-panel-sub">
                <span className="soon-badge">Binnenkort</span> Met de trainingsbouwer zet je deze oefening straks meteen in je training.
              </span>
            </section>
          )}

          {d && (
            <>
              <section className="card-section">
                <h2 className="panel-title" style={{ letterSpacing: '0.02em' }}>
                  Doelstellingen
                </h2>
                <div className="objectives">
                  {d.objectives.map((o) => (
                    <span key={o}>{o}</span>
                  ))}
                </div>
              </section>

              <section className="card-section">
                <h2 className="panel-title" style={{ letterSpacing: '0.02em' }}>
                  Coachingpunten
                </h2>
                <ul className="coaching">
                  {d.coaching.map((c) => (
                    <li key={c}>
                      <CheckIcon size={20} strokeWidth={2.4} />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          <section className="card-section" style={{ gap: 12 }}>
            <h2 className="panel-title" style={{ letterSpacing: '0.02em' }}>
              Materiaal
            </h2>
            <div className="materials">
              {e.materials.map((m) => (
                <span key={m.name}>
                  <span>{m.name}</span>
                  <strong>{m.qty}</strong>
                </span>
              ))}
            </div>
          </section>

          <FeedbackForm key={e.id} exerciseId={e.id} version={versions.length > 1 && version ? `${versionIdx + 1}. ${version.name}` : null} />
        </aside>
      </div>

      {d && (
        <section className="detail-related">
          <div className="related-head">
            <h2 className="section-title">Past goed bij</h2>
            <Link to="/">Alle oefeningen</Link>
          </div>
          <div className="related-grid">
            {d.related.map(({ id: rid, fit }) => {
              const r = EXERCISE_BY_ID[rid];
              return (
                <Link key={rid} to={`/oefeningen/${rid}`} className="related-card">
                  <div className="related-media">
                    <Pitch variant={r.variant} />
                  </div>
                  <span className="related-body">
                    <span className="related-fit">{fit}</span>
                    <span className="related-title">{r.title}</span>
                    <span className="related-meta">
                      {r.min} min · {r.players}
                      {/^\d+$/.test(r.players) || /^\d+–\d+$/.test(r.players) ? ' spelers' : ''}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
