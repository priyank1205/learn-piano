import { afterEach, describe, expect, it, vi } from 'vitest';

function keyboard() {
  return {
    id: 'casio-usb',
    name: 'CTK-2400',
    state: 'connected',
    connection: 'open',
    manufacturer: 'Casio',
    addListener: vi.fn<(event: string, receive: (data: unknown) => void) => void>(),
  };
}

const ports = vi.hoisted(() => ({
  inputs: [] as ReturnType<typeof keyboard>[],
  enable: vi.fn<() => Promise<void>>(),
  addListener: vi.fn<(event: string, handle: () => void) => void>(),
}));
vi.mock('webmidi', () => ({ WebMidi: ports }));

async function setup() {
  vi.stubGlobal('navigator', { requestMIDIAccess: vi.fn() });
  const { midi } = await import('./midi.ts');
  await midi.enable();
  const refresh = (event: string) =>
    ports.addListener.mock.calls.find(([name]) => name === event)![1]();
  return { midi, refresh };
}

afterEach(() => {
  ports.inputs = [];
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe('keyboard connection', () => {
  it('distinguishes MIDI access from a connected device', async () => {
    const { midi, refresh } = await setup();
    expect(midi.status).toBe('ready');
    expect(midi.connectedInput).toBeUndefined();
    const unplugged = vi.fn();
    const stop = midi.onDisconnect(unplugged);
    ports.inputs = [keyboard()];
    refresh('connected');
    expect(midi.connectedInput?.name).toBe('CTK-2400');
    ports.inputs[0]!.state = 'disconnected';
    refresh('disconnected');
    expect(midi.connectedInput).toBeUndefined();
    refresh('disconnected');
    expect(unplugged).toHaveBeenCalledTimes(1);
    stop();
  });

  it('retries permission after a denial', async () => {
    ports.enable.mockRejectedValueOnce(new Error('Access denied'));
    const { midi } = await setup();
    expect(midi.status).toBe('error');
    expect(midi.error).toBe('Access denied');
    await midi.enable();
    expect(midi.status).toBe('ready');
    expect(midi.error).toBeNull();
  });

  it('subscribes once per input even when the USB port ID is reused', async () => {
    const { midi, refresh } = await setup();
    const receive = vi.fn();
    const stop = midi.subscribe(receive);
    for (let i = 0; i < 2; i++) {
      const input = keyboard();
      ports.inputs = [input];
      refresh('connected');
      refresh('connected');
      expect(input.addListener).toHaveBeenCalledTimes(1);
      input.addListener.mock.calls[0]![1]({ data: [0x90, 60, 100], timestamp: 1000 });
      ports.inputs = [];
      refresh('disconnected');
    }
    expect(receive).toHaveBeenCalledTimes(2);
    expect(receive).toHaveBeenLastCalledWith(
      expect.objectContaining({ portId: 'casio-usb', pitch: 60, type: 'on' })
    );
    stop();
  });
});

// Exercise the real decoder, runner, grader, scheduler and weekly count with a
// USB port double, an explicit paint clock and no access to a user's database.
it('grades one simulated key press, then stops on unplug without adding a miss', async () => {
  const input = keyboard();
  ports.inputs = [input];
  const { midi, refresh } = await setup();
  const { practice } = await import('./drills/practice.ts');
  const { runner } = await import('./grade/runner.ts');
  const { store } = await import('./store/store.ts');
  const { stores } = await import('./store/db.ts');
  vi.spyOn(store, 'load').mockResolvedValue();
  for (const db of Object.values(stores)) {
    vi.spyOn(db, 'setItem').mockResolvedValue(undefined);
    vi.spyOn(db, 'keys').mockResolvedValue([]);
  }
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    frames.push(callback)
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const stop = midi.onDisconnect(() => practice.end());
  await practice.start(['kt-geography']);
  frames.shift()!(50);
  frames.shift()!(100);
  expect(runner.state).toBe('waiting');
  const pitch = runner.spec!.expected.events[0]!.pitches[0]!;
  input.addListener.mock.calls[0]![1]({ data: [0x90, pitch, 100], timestamp: 570 });
  runner.submit();
  // Unplug before even the first database write can finish.
  practice.next();
  ports.inputs = [];
  refresh('disconnected');
  expect(practice.status).toBe('idle');
  expect(runner.state).toBe('idle');
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBeTypeOf('number'));
  expect(store.current).toBeNull();
  expect(store.adherence().thisWeek?.sessions).toBe(1);
  expect(store.recentReps[0]).toMatchObject({ correct: true, latencyMs: 470 });
  expect(store.recentReps).toHaveLength(1);
  stop();
});

it('runs the three planned blocks as one practice session and changes decks only between prompts', async () => {
  ports.inputs = [keyboard()];
  await setup();
  const { practice } = await import('./drills/practice.ts');
  const { freshRun, practicePlan } = await import('./first/profile.ts');
  const { store } = await import('./store/store.ts');
  const { stores } = await import('./store/db.ts');
  vi.spyOn(store, 'load').mockResolvedValue();
  for (const db of Object.values(stores)) {
    vi.spyOn(db, 'setItem').mockResolvedValue(undefined);
    vi.spyOn(db, 'keys').mockResolvedValue([]);
  }
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 1)
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const clock = vi.spyOn(Date, 'now').mockReturnValue(100000);
  const blocks = practicePlan(freshRun(['songs']));
  await practice.start(
    blocks.map((b) => b.nodeId),
    blocks
  );
  expect(store.sessions[0]?.plannedBudgetMin).toBe(10);
  expect(practice.current?.nodeIds).toContain(blocks[0]!.nodeId);
  clock.mockReturnValue(280000);
  expect(practice.blockIndex).toBe(0);
  practice.next();
  expect(practice.blockIndex).toBe(1);
  expect(practice.current?.nodeIds).toContain(blocks[1]!.nodeId);
  practice.next(true);
  expect(practice.current?.nodeIds).toContain(blocks[2]!.nodeId);
  clock.mockReturnValue(460000);
  practice.next();
  expect(practice.endedBecause).toBe('exhausted');
  expect(practice.block).toBeUndefined();
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBe(460000));
  expect(store.sessions).toHaveLength(1);
  expect(store.recentReps).toHaveLength(0);
});

async function startDaily() {
  const input = keyboard();
  ports.inputs = [input];
  await setup();
  const { practice } = await import('./drills/practice.ts');
  const { runner } = await import('./grade/runner.ts');
  const { store } = await import('./store/store.ts');
  const { stores } = await import('./store/db.ts');
  const { DailyFlow } = await import('./daily/flow.ts');
  const { itemsForNode } = await import('./drills/registry.ts');
  vi.spyOn(store, 'load').mockResolvedValue();
  for (const db of Object.values(stores)) {
    vi.spyOn(db, 'setItem').mockResolvedValue(undefined);
    vi.spyOn(db, 'keys').mockResolvedValue([]);
  }
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    frames.push(callback)
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  await practice.startScheduled(10, true);
  const item = itemsForNode('kt-geography')[0]!;
  vi.spyOn(practice.planner!, 'next')
    .mockReturnValueOnce({ item, reason: 'due', state: null })
    .mockReturnValue(null);
  const flow = new DailyFlow(10, 'keys', false, false);
  flow.begin(0);
  const arm = () => {
    flow.next();
    frames.shift()!(50);
    frames.shift()!(100);
    expect(runner.state).toBe('waiting');
  };
  return { flow, practice, input, runner, store, arm };
}

it('records the MIDI review and the ungraded warm-up as one daily session', async () => {
  const { flow, practice, input, runner, store, arm } = await startDaily();
  expect(runner.state).toBe('idle');
  for (const pitch of [60, 62, 64, 60]) {
    flow.key({ pitch, down: true, ts: 20 });
    flow.key({ pitch, down: false, ts: 40 });
  }
  arm();
  const pitch = runner.spec!.expected.events[0]!.pitches[0]!;
  input.addListener.mock.calls[0]![1]({ data: [0x90, pitch, 100], timestamp: 570 });
  runner.submit();
  flow.tick(600);
  expect(flow.note).toBe('You found it.');
  flow.tick(1550);
  expect(flow.task).toBe('echo');
  expect(runner.state).toBe('idle');
  flow.pause();
  flow.resume(52000);
  flow.tick(53100);
  flow.finish();
  expect(practice.status).toBe('idle');
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBeTypeOf('number'));
  expect(store.sessions).toHaveLength(1);
  expect(store.recentReps).toHaveLength(1);
  expect(store.sessions[0]).toMatchObject({
    plannedBudgetMin: 10,
    reps: 1,
    correct: 1,
    durationMin: 2650 / 60000,
    daily: { phrases: 1, activeMs: 2650 },
  });
  expect(store.adherence().thisWeek?.sessions).toBe(1);
});

it('counts a guided phrase by itself and leaves a silent review out of the schedule', async () => {
  const { flow, runner, store, arm } = await startDaily();
  arm();
  runner.submit();
  flow.tick(600);
  flow.next();
  for (const pitch of [60, 64, 65, 67]) {
    flow.key({ pitch, down: true, ts: 650 });
    flow.key({ pitch, down: false, ts: 720 });
  }
  flow.tick(800);
  flow.finish();
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBeTypeOf('number'));
  expect(store.recentReps).toHaveLength(0);
  expect(store.itemState.size).toBe(0);
  expect(store.sessions[0]?.daily?.phrases).toBe(1);
  expect(store.adherence().thisWeek?.sessions).toBe(1);
});

it('allows an empty daily visit to end without manufacturing a session or a miss', async () => {
  const { flow, store, arm } = await startDaily();
  arm();
  flow.pause();
  flow.finish();
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBeTypeOf('number'));
  expect(store.recentReps).toHaveLength(0);
  expect(store.adherence().thisWeek?.sessions ?? 0).toBe(0);
});

it('checkpoints MIDI takes, exports them with a session, and uses them on the next day', async () => {
  const { flow, store, arm } = await startDaily();
  const { stores } = await import('./store/db.ts');
  const { dailyPlan, recordings } = await import('./journey/plan.ts');
  const { DailyFlow } = await import('./daily/flow.ts');
  const { practice } = await import('./drills/practice.ts');
  const send = (target: InstanceType<typeof DailyFlow>, notes: number[]) => {
    notes.forEach((pitch, i) => {
      target.key({ pitch, down: true, ts: 100 + i * 500 });
      target.key({ pitch, down: false, ts: 300 + i * 500 });
    });
  };
  arm();
  flow.next();
  send(flow, [60, 62, 64, 65, 67]);
  await vi.waitFor(() =>
    expect(store.current?.daily?.performance?.first?.corrections).toBe(1)
  );
  expect(store.current?.daily?.performance?.latest).toBeNull();
  flow.next();
  flow.next();
  send(flow, [60, 64, 65, 67]);
  flow.finish();
  await vi.waitFor(() => expect(store.sessions[0]?.endTs).toBeTypeOf('number'));
  const saved = vi.mocked(stores.sessionLog.setItem).mock.calls.at(-1)!;
  vi.mocked(stores.sessionLog.keys).mockResolvedValue([saved[0]]);
  vi.spyOn(stores.sessionLog, 'getItem').mockResolvedValue(saved[1]);
  const backup = JSON.parse(JSON.stringify(await store.exportBackup()));
  const [recording] = recordings(backup.sessionLog);
  expect(recording?.first?.notes).toHaveLength(5);
  expect(recording?.latest?.notes).toHaveLength(4);
  expect(recording?.latest?.notes.at(-1)?.duration).toBeCloseTo(0.2);
  expect(backup.repLog).toHaveLength(0);
  const tomorrow = new Date(recording!.ts);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const plan = dailyPlan(undefined, [], backup.sessionLog, tomorrow.getTime());
  expect(plan.recall?.sourceId).toBe(recording?.id);
  vi.spyOn(Date, 'now').mockReturnValue(tomorrow.getTime());
  await practice.startScheduled(3, true);
  const second = new DailyFlow(
    3,
    plan.focus,
    false,
    plan.gentle,
    plan.alternate,
    plan.recall
  );
  second.begin(0);
  send(second, [60, 64]);
  second.finish();
  await vi.waitFor(() => expect(store.sessions[1]?.endTs).toBeTypeOf('number'));
  expect(store.sessions[1]?.daily?.recall).toMatchObject({
    outcome: 'independent',
    sourceId: recording?.id,
  });
  expect(store.sessions[1]?.daily?.performance).toBeUndefined();
  expect(store.itemState.size).toBe(0);
  expect(recordings(store.sessions)).toHaveLength(1);
});
