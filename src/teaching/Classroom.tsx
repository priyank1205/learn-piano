import { isolate, type Signal } from './diagnosis.ts';
import {
  Activity,
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { store } from '../store/store.ts';
import Icon from '../Icon.tsx';
import type { Lesson } from './lesson.ts';
import './teaching.css';

const Repair = lazy(() => import('./Repair.tsx'));
const Walkthrough = lazy(() => import('./Walkthrough.tsx'));
type Request = {
  problem?: Signal;
  id: string;
  build: () => Lesson;
  preview: boolean;
  before?: () => void;
  after?: () => void;
};
type Open = (
  request: Request,
  automatic: boolean,
  trigger: HTMLButtonElement | null
) => void;
const Teacher = createContext<Open | null>(null);

export function Guide({
  cue,
  help,
  auto = true,
  ...request
}: Request & { cue: string; help?: boolean; auto?: boolean }) {
  const open = useContext(Teacher);
  const trigger = useRef<HTMLButtonElement>(null);
  const start = useEffectEvent(() => open?.(request, true, trigger.current));
  useEffect(() => {
    if (!auto || !store.settings.teaching?.automatic) return;
    const frame = requestAnimationFrame(() => start());
    return () => cancelAnimationFrame(frame);
  }, [auto, request.id]);
  if (!open) return null;
  return (
    <button
      ref={trigger}
      className="teach-invite"
      onClick={() => open(request, false, trigger.current)}
    >
      <Icon name="sparkle" size={17} />
      <span>{cue}</span>
      <strong>
        {request.problem ? 'Work through it' : help ? 'Help me here' : 'Guide me'}{' '}
        <Icon name="arrow" size={15} />
      </strong>
    </button>
  );
}

// Activity preserves the lesson's position but disconnects its listeners while
// the private example owns audio, computer keys and the MIDI subscription.
export default function Classroom({
  children,
  onActive,
  daily = false,
  standalone = false,
}: {
  children: ReactNode;
  onActive?: (active: boolean) => void;
  daily?: boolean;
  standalone?: boolean;
}) {
  const [visit, show] = useState<{
    id: string;
    lesson: Lesson;
    preview: boolean;
    trigger: HTMLButtonElement | null;
    top: number;
    after?: () => void;
  }>();
  const [fix, tackle] = useState<{ problem: Signal; screen: boolean }>();
  const opened = useRef(new Set<string>());
  const open: Open = (
    { id, build, preview, before, after, problem },
    automatic,
    trigger
  ) => {
    if (visit || (automatic && (daily || opened.current.has(id)))) return;
    opened.current.add(id);
    const lesson = build();
    tackle(problem && !lesson.separate ? { problem, screen: preview } : undefined);
    before?.();
    onActive?.(true);
    show({ id, lesson, preview, trigger, top: window.scrollY, after });
    window.scrollTo(0, 0);
  };
  function close(restore = true) {
    if (!visit) return;
    onActive?.(false);
    visit.after?.();
    show(undefined);
    tackle(undefined);
    if (restore)
      requestAnimationFrame(() => {
        if (!visit.trigger?.isConnected) return;
        visit.trigger.focus({ preventScroll: true });
        window.scrollTo(0, visit.top);
      });
  }
  const exit = useEffectEvent(close);
  useEffect(() => {
    if (!visit) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exit();
      }
    };
    const leave = () => exit(false);
    window.addEventListener('keydown', key);
    window.addEventListener('hashchange', leave);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', leave);
    };
  }, [visit]);
  const content = visit && (
    <Suspense fallback={<p role="status">Preparing your example…</p>}>
      {fix ? (
        <Repair
          initial={isolate(visit.id, visit.lesson, fix.problem)}
          preview={fix.screen}
          daily={daily}
          close={() => close()}
        />
      ) : (
        <Walkthrough
          {...visit}
          daily={daily}
          close={() => close()}
          coach={(problem, screen) => tackle({ problem, screen })}
        />
      )}
    </Suspense>
  );
  return (
    <Teacher.Provider value={open}>
      <Activity mode={visit ? 'hidden' : 'visible'}>{children}</Activity>
      {visit && standalone ? <main>{content}</main> : content}
    </Teacher.Provider>
  );
}
