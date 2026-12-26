import { correction, sizeOf } from './keyboard/range.ts';
import { useMidiState } from './midi.ts';
import { currentVisit } from './daily/schedule.ts';
import { startToday } from './daily/start.ts';
import { usePracticeTime } from './journey/usePracticeTime.ts';
import Classroom from './teaching/Classroom.tsx';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Inspector from './Inspector.tsx';
import AudioScreen from './Audio.tsx';
import TrainerScreen from './Trainer.tsx';
import ProgressScreen from './Progress.tsx';
import HudScreen from './Hud.tsx';
import Home from './Home.tsx';
import ConnectButton from './ConnectButton.tsx';
import Icon from './Icon.tsx';
import { audio, session, useAudioSession } from './audio/index.ts';
import { practicePlan } from './first/profile.ts';
import { counts, store, useProgressStore } from './store/index.ts';

const ProgressCheck = lazy(() => import('./validation/Progress.tsx'));
const History = lazy(() => import('./history/History.tsx'));
const Live = lazy(() => import('./live/Studio.tsx'));
const Concert = lazy(() => import('./concert/Studio.tsx'));
const Artistry = lazy(() => import('./artistry/Studio.tsx'));
const Independence = lazy(() => import('./independence/Studio.tsx'));
const Musicianship = lazy(() => import('./musicianship/Studio.tsx'));
const Ensemble = lazy(() => import('./ensemble/Ensemble.tsx'));
const Diploma = lazy(() => import('./diploma/Diploma.tsx'));
const Musicality = lazy(() => import('./musicality/Musicality.tsx'));
import { validVisit } from './teaching/returns.ts';
const Notebook = lazy(() => import('./teaching/Notebook.tsx'));
const PianoBridge = lazy(() => import('./keyboard/PianoBridge.tsx'));
const Check = lazy(() => import('./keyboard/Check.tsx'));
const Exam = lazy(() => import('./exam/Exam.tsx'));
const Planner = lazy(() => import('./planner/Planner.tsx'));
const Technique = lazy(() => import('./technique/Technique.tsx'));
const Improv = lazy(() => import('./improv/Improv.tsx'));
const PerformanceRoom = lazy(() => import('./performance/Room.tsx'));
const Portfolio = lazy(() => import('./portfolio/Portfolio.tsx'));
const Roadmap = lazy(() => import('./curriculum/Roadmap.tsx'));
const Theory = lazy(() => import('./theory/Theory.tsx'));
const Ear = lazy(() => import('./ear/Ear.tsx'));
const Reading = lazy(() => import('./reading/Reading.tsx'));
const Path = lazy(() => import('./curriculum/Path.tsx'));
const Book = lazy(() => import('./book/Book.tsx'));
const Piece = lazy(() => import('./lesson/Piece.tsx'));
const Add = lazy(() => import('./lesson/add/Add.tsx'));
const Song = lazy(() => import('./song/Song.tsx'));
const Daily = lazy(() => import('./daily/Daily.tsx'));
const GraderScreen = lazy(() => import('./Grader.tsx'));
const FirstSessionPage = lazy(() => import('./first/FirstSession.tsx'));

const NAV = [
  { path: '/', label: 'Tonight', icon: 'moon' },
  { path: '/daily', label: 'Practise', icon: 'piano' },
  { path: '/path', label: 'Path', icon: 'journey' },
  { path: '/songs', label: 'Songs', icon: 'song' },
  { path: '/play', label: 'Free play', icon: 'waveform' },
  { path: '/journey', label: 'Journey', icon: 'progress' },
] as const;

const WORKSHOP = [
  { path: '/piano', label: 'My piano', icon: 'piano' },
  { path: '/check', label: 'Keyboard check', icon: 'metronome' },
  { path: '/grader', label: 'Grader bench', icon: 'sliders' },
  { path: '/audio', label: 'Sound & clock', icon: 'sound' },
  { path: '/inspector', label: 'MIDI inspector', icon: 'piano' },
] as const;

const ALIASES: Record<string, string> = {
  '/hud': '/play',
  '/progress': '/journey',
  '/free': '/train',
  '/practice-plan': '/train',
};

function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHash = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [path, query] = hash.slice(1).split('?');
  const raw = path || '/';
  const params = new URLSearchParams(query);
  return {
    raw,
    query: params,
    // A longer session is the daily ten minutes, then set pieces.
    total: Math.min(60, Number(params.get('minutes')) || 0),
    launch: params.has('start'),
    opening: !hash,
    route: ALIASES[raw] ?? raw,
    /** A song the pianist added sits under Songs, not on the path. */
    own: !!params.get('id')?.startsWith('own-'),
    deck: params.get('deck'),
    piece: params.get('piece'),
    view: params.get('view'),
    easy: params.get('edition') === 'easy',
  };
}

function AudioControl() {
  const s = useAudioSession();
  const ready = s.status === 'ready';
  return (
    <button
      className="sound-control"
      disabled={s.status === 'starting'}
      onClick={() =>
        ready
          ? session.setMode(audio.mode === 'dry' ? 'sustained' : 'dry')
          : void session.startSound()
      }
      title={
        ready
          ? 'Switch between dry and sustained playback'
          : (s.error ?? 'Enable piano sound')
      }
    >
      <Icon name={ready ? 'sound' : 'mute'} size={17} />
      {ready
        ? audio.mode === 'dry'
          ? 'Dry'
          : 'Sustained'
        : s.status === 'starting'
          ? 'Starting…'
          : s.status === 'error'
            ? 'Retry sound'
            : 'Start sound'}
    </button>
  );
}

function Workshop({ route }: { route: string }) {
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button
        className="icon-button"
        popoverTarget="workshop"
        title="Workshop"
        aria-label="Workshop"
      >
        <Icon name="settings" size={20} />
      </button>
      <div popover="auto" className="workshop-menu" id="workshop" ref={menu}>
        <div className="eyebrow">Workshop</div>
        {WORKSHOP.map((r) => (
          <a
            key={r.path}
            href={'#' + r.path}
            aria-current={route === r.path ? 'page' : undefined}
            onClick={() => menu.current?.hidePopover()}
          >
            <Icon name={r.icon} />
            {r.label}
          </a>
        ))}
      </div>
    </>
  );
}

export default function App() {
  const { raw, route, query, deck, piece, view, easy, opening, total, launch, own } =
    useHashRoute();
  const s = useProgressStore();
  const now = usePracticeTime();
  const savedVisit = currentVisit(s.settings.coach, now);
  const visit =
    (savedVisit?.task.area === 'coaching' &&
      !validVisit(savedVisit.task.href, s.settings)) ||
    (savedVisit?.task.area === 'range' && sizeOf(s.settings) !== 88)
      ? undefined
      : savedVisit;
  const first = ['/first', '/fingerprint', '/plan'].includes(route);
  const profile = s.settings.firstSession?.profile;
  const welcome =
    opening &&
    s.status === 'ready' &&
    !s.settings.firstSession &&
    !s.sessions.some(counts) &&
    !s.itemState.size;
  useEffect(() => {
    if (welcome) window.location.replace('#/first');
  }, [welcome]);
  const workshop = WORKSHOP.find((r) => r.path === route);
  const current =
    workshop ??
    NAV.find(
      (r) =>
        r.path ===
        (route === '/portfolio' || route === '/performance'
          ? '/journey'
          : route === '/train'
            ? '/daily'
            : route === '/add'
              ? '/songs'
              : route === '/musicality' ||
                  route === '/technique' ||
                  route === '/reading' ||
                  route === '/ear' ||
                  route === '/theory' ||
                  route === '/improv' ||
                  route === '/live' ||
                  route === '/concert' ||
                  route === '/artistry' ||
                  route === '/independence' ||
                  route === '/musicianship' ||
                  route === '/ensemble' ||
                  route === '/diploma' ||
                  route === '/roadmap' ||
                  route === '/exam' ||
                  route === '/planner' ||
                  route === '/tunes' ||
                  route === '/piece'
                ? own
                  ? '/songs'
                  : '/path'
                : route)
    ) ??
    NAV[0];
  useEffect(() => {
    void store.load();
  }, []);
  const port = useMidiState().connectedInput?.id;
  const shift = correction(s.settings, port);
  useEffect(() => {
    session.shiftMs = shift;
  }, [shift]);
  const professional =
    query.has('professional') || query.has('application') || query.has('brief');
  useEffect(() => {
    document.title =
      (first
        ? 'First session'
        : route === '/teacher'
          ? 'Practice notes'
          : route === '/concert'
            ? 'Concert readiness'
            : route === '/live'
              ? 'Live performance'
              : route === '/independence'
                ? 'Concert-level independence'
                : route === '/artistry'
                  ? 'Independent artistry'
                  : route === '/musicianship'
                    ? professional
                      ? 'Professional musicianship'
                      : 'Advanced musicianship'
                    : route === '/ensemble'
                      ? 'Ensemble playing'
                      : route === '/diploma'
                        ? 'Diploma studio'
                        : route === '/performance'
                          ? 'Performance studio'
                          : route === '/portfolio'
                            ? 'Performance portfolio'
                            : route === '/add'
                              ? 'Add a song'
                              : route === '/musicality'
                                ? 'Musicality'
                                : route === '/technique'
                                  ? 'Technique'
                                  : route === '/improv'
                                    ? 'Improvisation'
                                    : route === '/roadmap'
                                      ? 'Your piano roadmap'
                                      : route === '/planner'
                                        ? 'Your plan'
                                        : route === '/exam'
                                          ? 'Stage exams'
                                          : route === '/reading'
                                            ? 'Sight-reading'
                                            : route === '/tunes' || route === '/piece'
                                              ? route === '/tunes'
                                                ? 'Tune book'
                                                : own
                                                  ? 'Your pieces'
                                                  : 'Set pieces'
                                              : route === '/theory'
                                                ? 'Music theory'
                                                : route === '/ear'
                                                  ? 'Ear training'
                                                  : current.label) + ' · Learn Piano';
  }, [current, first, route, own, professional]);
  if (
    welcome ||
    ((first || route === '/daily' || opening || raw === '/practice-plan') &&
      (s.status === 'idle' || s.status === 'loading'))
  )
    return <main aria-busy="true" />;
  if (route === '/daily' && s.status === 'ready')
    return (
      <Suspense fallback={<main aria-busy="true" />}>
        <Daily
          key={query.toString()}
          total={total}
          launch={launch}
          routine={query.has('routine')}
        />
      </Suspense>
    );
  if (first && s.status === 'ready')
    return (
      <Suspense fallback={<main aria-busy="true" />}>
        <Classroom standalone>
          <FirstSessionPage key={route} route={route} />
        </Classroom>
      </Suspense>
    );

  return (
    <div className={workshop ? 'app workshop' : 'app'}>
      <header>
        <div className="masthead">
          <a className="brand" href="#/">
            <img src="/favicon.svg" alt="" width="33" height="33" />
            Learn Piano
          </a>
          <nav aria-label="Main">
            {NAV.map((r) => (
              <a
                key={r.path}
                href={'#' + r.path + (r.path === '/daily' ? '?start' : '')}
                onClick={r.path === '/daily' ? () => startToday() : undefined}
                aria-current={current === r ? 'page' : undefined}
              >
                <Icon name={r.icon} size={17} /> {r.label}
              </a>
            ))}
          </nav>
          <div className="instrument">
            <ConnectButton compact />
            <AudioControl />
            <Workshop route={route} />
          </div>
        </div>
      </header>
      <main>
        {visit && route !== '/' ? (
          <a className="coach-return" href="#/daily">
            <Icon name="piano" size={17} />
            <span>
              <strong>{visit.task.title}</strong> <span>{visit.task.cue}</span>
            </span>{' '}
            <strong>Reflect &amp; finish</strong>
          </a>
        ) : (
          query.has('checkpoint') && (
            <a
              className="text-link"
              href={'#/path?stage=' + encodeURIComponent(query.get('checkpoint')!)}
            >
              <Icon name="previous" size={15} /> Review stage progress
            </a>
          )
        )}
        <Classroom key={route}>
          {workshop && route !== '/check' && (
            <h1 className="page-title">{workshop.label}</h1>
          )}
          {route === '/inspector' ? (
            <Inspector />
          ) : route === '/audio' ? (
            <AudioScreen />
          ) : route === '/teacher' ? (
            <Suspense fallback={<p aria-busy="true">Opening practice notes…</p>}>
              <Notebook key={query.toString()} query={query} />
            </Suspense>
          ) : route === '/piano' ? (
            <Suspense fallback={<p aria-busy="true">Opening your piano…</p>}>
              {s.status === 'ready' ? (
                <PianoBridge key={query.toString()} query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load your progress. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/check' ? (
            <Suspense fallback={<p aria-busy="true">Opening the check…</p>}>
              {s.status === 'ready' ? (
                <Check />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open the check. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/grader' ? (
            <Suspense fallback={<p aria-busy="true">Opening the grader…</p>}>
              <GraderScreen />
            </Suspense>
          ) : route === '/train' ? (
            <TrainerScreen
              key={raw + (deck ?? '')}
              blocks={
                raw === '/practice-plan' && profile
                  ? practicePlan(profile, s.recentReps)
                  : undefined
              }
              initialMode={
                raw === '/free' || raw === '/practice-plan' ? 'free' : 'scheduled'
              }
              initialDeck={deck}
            />
          ) : route === '/musicality' ||
            route === '/technique' ||
            route === '/improv' ||
            route === '/exam' ||
            route === '/planner' ||
            route === '/diploma' ||
            route === '/artistry' ||
            route === '/independence' ||
            route === '/musicianship' ||
            route === '/ensemble' ||
            route === '/live' ||
            route === '/concert' ||
            route === '/roadmap' ? (
            <Suspense fallback={<p aria-busy="true">Opening your practice…</p>}>
              {s.status === 'ready' ? (
                route === '/musicality' ? (
                  <Musicality key={query.toString()} query={query} />
                ) : route === '/technique' ? (
                  <Technique key={query.toString()} query={query} />
                ) : route === '/improv' ? (
                  <Improv query={query} />
                ) : route === '/planner' ? (
                  <Planner />
                ) : route === '/exam' ? (
                  <Exam query={query} />
                ) : route === '/live' ? (
                  <Live key={query.toString()} query={query} />
                ) : route === '/concert' ? (
                  <Concert key={query.toString()} query={query} />
                ) : route === '/artistry' ? (
                  <Artistry />
                ) : route === '/independence' ? (
                  <Independence key={query.toString()} query={query} />
                ) : route === '/musicianship' ? (
                  <Musicianship key={query.toString()} query={query} />
                ) : route === '/ensemble' ? (
                  <Ensemble key={query.toString()} query={query} />
                ) : route === '/diploma' ? (
                  <Diploma key={query.toString()} query={query} />
                ) : (
                  <Roadmap key={query.toString()} query={query} />
                )
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load your progress. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/theory' ? (
            <Suspense fallback={<p aria-busy="true">Opening music theory…</p>}>
              {s.status === 'ready' ? (
                <Theory query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open music theory. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/ear' ? (
            <Suspense fallback={<p aria-busy="true">Opening ear training…</p>}>
              {s.status === 'ready' ? (
                <Ear
                  key={query.toString()}
                  lab={query.has('lab')}
                  lesson={query.get('lesson')}
                />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open ear training. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/reading' ? (
            <Suspense fallback={<p aria-busy="true">Opening your score…</p>}>
              {s.status === 'ready' ? (
                <Reading key={query.toString()} level={query.get('level')} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open sight-reading. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/tunes' ? (
            <Suspense fallback={<p aria-busy="true">Opening the tune book…</p>}>
              {s.status === 'ready' ? (
                <Book query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open the tune book. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/piece' ? (
            <Suspense fallback={<p aria-busy="true">Opening the piece…</p>}>
              {s.status === 'ready' ? (
                <Piece query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open your pieces. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/add' ? (
            <Suspense fallback={<p aria-busy="true">Opening…</p>}>
              {s.status === 'ready' ? (
                <Add />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open your pieces. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/path' ? (
            <Suspense fallback={<p aria-busy="true">Opening your path…</p>}>
              {s.status === 'ready' ? (
                <Path query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load your path. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/songs' ? (
            <Suspense fallback={<p aria-busy="true">Opening songs…</p>}>
              {s.status === 'ready' ? (
                <Song
                  query={query}
                  id={piece}
                  easy={easy}
                  view={view === 'classical' || view === 'mine' ? view : 'all'}
                />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t open your songs. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/portfolio' || route === '/performance' ? (
            <Suspense fallback={<p aria-busy="true">Opening your recordings…</p>}>
              {s.status === 'ready' ? (
                route === '/performance' ? (
                  <PerformanceRoom key={query.toString()} query={query} />
                ) : (
                  <Portfolio query={query} key={query.toString()} />
                )
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load recordings. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/play' ? (
            <HudScreen />
          ) : route === '/journey' && query.has('history') ? (
            <Suspense fallback={<p aria-busy="true">Opening practice history…</p>}>
              {s.status === 'ready' ? (
                <History key={query.toString()} query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load your history. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/journey' && query.has('progress') ? (
            <Suspense fallback={<p aria-busy="true">Opening your checks…</p>}>
              {s.status === 'ready' ? (
                <ProgressCheck key={query.toString()} query={query} />
              ) : s.status === 'error' ? (
                <p role="alert">Couldn’t load your progress. Reload to try again.</p>
              ) : null}
            </Suspense>
          ) : route === '/journey' ? (
            <ProgressScreen />
          ) : (
            <Home />
          )}
        </Classroom>
      </main>
    </div>
  );
}
