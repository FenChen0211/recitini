import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMemoryLearnerStorage,
  createIndexedDbLearnerStorage,
} from './adapters/storage/index.js';
import { buildWireframeClozeBlanks } from './session/cloze-wireframe.js';
import { App } from './App.js';
import { DEMO_EN_DOCUMENT as demo } from './features/library/demo-articles.js';
import { clearImportDraft } from './features/library/import-draft.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearImportDraft();
});

it.each([
  {
    lang: 'zh',
    submit: '提交回忆',
    missing: '漏写',
    extra: '多写',
    replaced: '原文',
    actual: '你的输入',
  },
  {
    lang: 'en',
    submit: 'Submit recall',
    missing: 'Missing',
    extra: 'Extra',
    replaced: 'Original',
    actual: 'Your answer',
  },
])(
  'localizes recall differences without changing the English passage ($lang)',
  async ({ lang, submit, missing, extra, replaced, actual }) => {
    const target = encodeURIComponent(demo.id + ':recall-stub:p1');
    const path = '/articles/' + demo.id + '/learn/' + target + '?lang=' + lang;
    for (const [answer, label, word] of [
      ['Dawn light', missing, 'slides'],
      ['Morning light slides across the quiet classroom. 你好', extra, '你好'],
    ] as const) {
      window.history.pushState({}, '', path);
      const app = render(<App storage={createMemoryLearnerStorage()} />);
      fireEvent.change(await screen.findByRole('textbox'), { target: { value: answer } });
      fireEvent.click(screen.getByText(submit));
      const list = screen.getByRole('list');
      expect(list).toHaveTextContent(label);
      expect(list).toHaveTextContent(word);
      if (answer === 'Dawn light') {
        expect(list).toHaveTextContent(replaced);
        expect(list).toHaveTextContent(actual);
        expect(list).toHaveTextContent('Morning');
        expect(list).toHaveTextContent('Dawn');
      }
      expect(
        screen.getByText('Morning light slides across the quiet classroom.'),
      ).toBeInTheDocument();
      app.unmount();
    }
  },
);

async function follow(name: string) {
  const link = await screen.findByRole('link', { name }).catch(() => null);
  if (link) {
    fireEvent.click(link);
    return;
  }
  fireEvent.click(await screen.findByRole('button', { name }));
}

async function openDemo(storage = createMemoryLearnerStorage()) {
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  await follow('Continue');
  await screen.findByText('Submit order');
}

function submitParagraphs(order = [/Morning light/, /Ms\. Wang/, /We take turns/]) {
  for (const [position, text] of order.entries()) {
    const cards = screen.getAllByRole('listitem');
    const index = cards.findIndex((card) => within(card).queryByText(text));
    expect(index).toBeGreaterThanOrEqual(position);
    for (let i = index; i > position; i--) {
      const card = screen.getByText(text).closest('li');
      if (!card) throw new Error('Missing paragraph card');
      fireEvent.click(within(card).getByRole('button', { name: 'Move up' }));
    }
  }
  fireEvent.click(screen.getByText('Submit order'));
}

async function goHome() {
  await follow('Article');
  await follow('Back to home');
}

it('auto-advances timed rounds using persisted progress', async () => {
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByText('Submit order');
  submitParagraphs();
  await screen.findByText('Sentence order · p2');
  expect(screen.queryByText('Paragraph order (full text)')).toBeNull();
});

it('pauses with save and exit and resumes from home', async () => {
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByText('Submit order');
  fireEvent.click(await screen.findByRole('button', { name: 'Save & exit' }));
  await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
  const paused = await storage.loadRecord(demo.id, demo.contentVersion);
  expect(paused?.learningSnapshot?.pausedAtUtc).toBeTruthy();
  expect(paused?.learningSnapshot?.plan.budget.budgetSeconds).toBe(300);
  await follow('Resume');
  await screen.findByText('Submit order');
});

it('routes an exhausted timed round through the round-end screen from home', async () => {
  let now = Date.parse('2026-12-29T10:00:00.000Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByText('Submit order');
  now += 290_000;
  submitParagraphs();
  await screen.findByText(/This round is full/);
  await goHome();
  fireEvent.click(await screen.findByRole('link', { name: 'Continue learning' }));
  await screen.findByText(/This round is full/);
  expect(screen.queryByText('Submit order')).toBeNull();
});

it('replays a committed pause after a lost acknowledgement without double charging', async () => {
  let now = Date.parse('2026-12-29T10:00:00.000Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByText('Submit order');
  now += 60_000;
  const execute = storage.execute.bind(storage);
  const writes = vi
    .spyOn(storage, 'execute')
    .mockImplementation(execute)
    .mockImplementationOnce(async (command) => {
      await execute(command);
      throw new Error('lost acknowledgement');
    });
  fireEvent.click(screen.getByRole('button', { name: 'Save & exit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Editing is paused');
  expect(screen.getByRole('button', { name: 'Submit order' })).toBeDisabled();
  for (const button of screen.getAllByRole('button', { name: /Move/ }))
    expect(button).toBeDisabled();
  now += 10_000;
  fireEvent.click(screen.getByRole('button', { name: 'Save & exit' }));
  await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
  expect(writes.mock.calls[1]).toEqual(writes.mock.calls[0]);
  const paused = await storage.loadRecord(demo.id, demo.contentVersion);
  expect(paused?.learningSnapshot?.plan.budget.usedSeconds).toBe(60);
});

it('does not redirect after leaving a pending exercise save', async () => {
  const storage = createMemoryLearnerStorage();
  await openDemo(storage);
  const execute = storage.execute.bind(storage);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes = vi.spyOn(storage, 'execute').mockImplementation(async (command) => {
    await gate;
    return execute(command);
  });
  submitParagraphs();
  await screen.findByText('Saving…');
  await follow('Skip (no completion)');
  await goHome();
  await follow('Paste to import');
  await act(async () => {
    release();
    await writes.mock.results[0]?.value;
  });
  expect(screen.getByLabelText('Body')).toBeInTheDocument();
  const record = await storage.loadRecord(demo.id, demo.contentVersion);
  expect(record?.learningSnapshot?.completedTargetIds).toHaveLength(1);
});

it('keeps cloze first-result after leaving the step', async () => {
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  const clozeStep = (await screen.findByText('Cloze window · p1')).closest('li');
  if (!clozeStep) throw new Error('missing cloze step');
  fireEvent.click(within(clozeStep).getByRole('link'));
  await screen.findByRole('button', { name: 'Check' });
  const input = screen.getAllByRole('textbox')[0];
  if (!input) throw new Error('missing cloze input');
  fireEvent.change(input, { target: { value: 'definitely-wrong' } });
  const checkButtons = screen.getAllByRole('button', { name: 'Check' });
  const firstCheck = checkButtons[0];
  if (!firstCheck) throw new Error('missing check button');
  fireEvent.click(firstCheck);
  await screen.findByText('First try: incorrect');
  await follow('Skip (no completion)');
  const again = (await screen.findByText('Cloze window · p1')).closest('li');
  if (!again) throw new Error('missing cloze step after skip');
  fireEvent.click(within(again).getByRole('link'));
  await screen.findByText('First try: incorrect');
  const record = await storage.loadRecord(demo.id, demo.contentVersion);
  expect(
    record?.learningSnapshot?.targetDrafts['demo-en-passage:cloze-stub:p1']?.blankDrafts?.some(
      (row) => row.firstResult,
    ),
  ).toBe(true);
});

it('enables cloze completion after resuming a fully checked step', async () => {
  const storage = createMemoryLearnerStorage();
  window.history.pushState({}, '', '/?lang=en');
  render(<App storage={storage} />);
  await follow('Open paragraph 2');
  await follow('Learning route');
  const clozeStep = (await screen.findByText('Cloze window · p1')).closest('li');
  if (!clozeStep) throw new Error('missing cloze step');
  fireEvent.click(within(clozeStep).getByRole('link'));
  await screen.findByRole('button', { name: 'Check' });

  const inputs = screen.getAllByRole('textbox');
  for (const [index, input] of inputs.entries()) {
    fireEvent.change(input, { target: { value: `answer-${String(index)}` } });
    const checkButtons = screen.getAllByRole('button', { name: 'Check' });
    const check = checkButtons[index];
    if (!check) throw new Error('missing check button');
    fireEvent.click(check);
    await screen.findByText(/First try:/);
  }

  const complete = screen.getByRole('button', { name: 'Complete step' });
  expect(complete).not.toHaveAttribute('disabled');

  await follow('Skip (no completion)');
  const again = (await screen.findByText('Cloze window · p1')).closest('li');
  if (!again) throw new Error('missing cloze step after skip');
  fireEvent.click(within(again).getByRole('link'));
  await screen.findByRole('button', { name: 'Complete step' });
  expect(screen.getByRole('button', { name: 'Complete step' })).not.toHaveAttribute('disabled');
});

it('hides article body until the learner shows the original', async () => {
  await openDemo();
  await follow('Skip (no completion)');
  await follow('Article');
  const showOriginal = await screen.findByRole('button', { name: 'Show original' });
  expect(screen.queryByText(/Morning light slides/)).toBeNull();
  fireEvent.click(showOriginal);
  await screen.findByText(/Morning light slides/);
});

it('hides canonical answers on paragraph and sentence cards', async () => {
  await openDemo();
  expect(screen.queryAllByText(/^p\d+$/)).toHaveLength(0);
  await follow('Skip (no completion)');
  await screen.findByText(/0\/9 steps done/);
  const step = screen.getByText('Sentence order · p2').closest('li');
  if (!step) throw new Error('missing sentence step');
  fireEvent.click(within(step).getByRole('link'));
  await screen.findByText('Submit order');
  expect(screen.queryAllByText(/^p\d+-s\d+$/)).toHaveLength(0);
  expect(screen.getByText('Card 1')).toBeInTheDocument();
});

it('resumes the same English demo after switching to Chinese', async () => {
  await openDemo();
  submitParagraphs();
  await screen.findByText(/1\/9 steps done/);
  await goHome();
  await screen.findByRole('link', { name: 'Continue learning' });
  fireEvent.click(screen.getByText('中文界面'));
  await follow('继续学习');
  await screen.findByText('句子排序 · p2');
});

it('resumes an imported article after the first practice', async () => {
  window.history.pushState({}, '', '/import?lang=en');
  render(<App storage={createMemoryLearnerStorage()} />);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My notes' } });
  fireEvent.change(screen.getByLabelText('Body'), {
    target: { value: 'One. Two.\n\nThree. Four.' },
  });
  fireEvent.click(screen.getByText('Preview segmentation'));
  fireEvent.click(await screen.findByText('Confirm save'));
  await follow('My notes');
  await follow('Learning route');
  await follow('Continue');
  await screen.findByText('Submit order');
  submitParagraphs([/One\./, /Three\./]);
  await goHome();
  await follow('Continue learning');
  await screen.findByText(/Sentence order · p/);
});

describe.each([
  { name: 'memory', create: createMemoryLearnerStorage },
  {
    name: 'IndexedDB',
    create: () => createIndexedDbLearnerStorage('route-' + crypto.randomUUID()),
  },
])('practice saves ($name)', ({ create }) => {
  async function openPractice(label: string) {
    const storage = create();
    window.history.pushState({}, '', '/?lang=en');
    render(<App storage={storage} />);
    await follow('Open paragraph 2');
    await follow('Learning route');
    const step = (await screen.findByText(label)).closest('li');
    if (!step) throw new Error('missing practice');
    fireEvent.click(within(step).getByRole('link'));
    return storage;
  }

  it('honors a reveal from a second tab before the first tab checks its answer', async () => {
    const storage = await openPractice('Cloze window · p1');
    const target = 'demo-en-passage:cloze-stub:p1';
    const [blank] = buildWireframeClozeBlanks(demo, 'p1', target);
    if (!blank) throw new Error('missing blank');
    const input = await screen.findByRole('textbox');
    const check = screen.getByText('Check');
    const other = render(<App storage={storage} />);
    fireEvent.click(await within(other.container).findByText('View comparison'));
    const saved = async () =>
      (await storage.loadRecord(demo.id, demo.contentVersion))?.learningSnapshot?.targetDrafts[
        target
      ]?.blankDrafts?.[0];
    await waitFor(async () => {
      expect((await saved())?.revealed).toBe(true);
    });
    fireEvent.change(input, { target: { value: blank.answer } });
    fireEvent.click(check);
    await waitFor(async () => {
      expect((await saved())?.firstResult).toBe('hinted');
    });
    await screen.findByText('First try: correct with help');
  });

  it('shows each cloze answer only on comparison and preserves the wrong first attempt', async () => {
    const storage = await openPractice('Cloze window · p3');
    const target = 'demo-en-passage:cloze-stub:p3';
    const blanks = buildWireframeClozeBlanks(demo, 'p3', target);
    const rows = await screen.findAllByRole('listitem');
    const [first, second] = rows;
    if (!first || !second || !blanks[1]) throw new Error('missing blanks');
    const input = within(first).getByRole('textbox');
    fireEvent.change(input, { target: { value: 'wrong' } });
    fireEvent.click(within(first).getByText('Check'));
    expect(screen.queryByText('Correct answer')).toBeNull();
    fireEvent.click(screen.getByText('View comparison'));
    expect(input).toHaveValue('wrong');
    expect(input).toBeDisabled();
    for (const [index, row] of rows.entries()) {
      const blank = blanks[index];
      if (!blank) throw new Error('missing blank');
      expect(within(row).getByText('Correct answer')).toBeInTheDocument();
      expect(within(row).getByText(blank.answer)).toBeInTheDocument();
    }
    const saved = async () =>
      (await storage.loadRecord(demo.id, demo.contentVersion))?.learningSnapshot?.targetDrafts[
        target
      ]?.blankDrafts;
    await waitFor(async () => {
      expect(await saved()).toMatchObject([
        { firstResult: 'incorrect', revealed: true, text: 'wrong' },
        { revealed: true },
      ]);
    });
    cleanup();
    window.history.replaceState({}, '', window.location.pathname + '?lang=zh');
    render(<App storage={storage} />);
    const resumed = (await screen.findAllByRole('listitem'))[1];
    if (!resumed) throw new Error('missing resumed blank');
    expect(screen.queryByText('正确答案')).toBeNull();
    fireEvent.change(within(resumed).getByRole('textbox'), { target: { value: blanks[1].answer } });
    fireEvent.click(within(resumed).getByText('检查'));
    expect(within(resumed).getByText('首次：提示后答对')).toBeInTheDocument();
    fireEvent.click(screen.getByText('查看对照'));
    expect(within(resumed).getByText('正确答案')).toBeInTheDocument();
    expect(within(resumed).getByText(blanks[1].answer)).toBeInTheDocument();
    await waitFor(async () => {
      expect((await saved())?.[1]?.firstResult).toBe('hinted');
    });
  });

  it('starts an editable cloze retry without replacing confirmed evidence', async () => {
    const storage = await openPractice('Cloze window · p1');
    const id = 'demo-en-passage:cloze-stub:p1';
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'first' } });
    fireEvent.click(screen.getByText('Check'));
    fireEvent.click(await screen.findByText('Complete step'));
    await screen.findByText(/1\/9 steps done/);
    const before = (await storage.loadRecord(demo.id, demo.contentVersion))?.learningSnapshot
      ?.targetDrafts[id];
    expect(before?.blankDrafts?.[0]?.text).toBe('first');
    await follow('Retry');
    const input = await screen.findByRole('textbox');
    expect(input).toBeEnabled();
    expect(input).toHaveValue('');
    expect(screen.getByText('Complete step')).toBeDisabled();
    fireEvent.change(input, { target: { value: 'second' } });
    await follow('Save & exit');
    await follow('Resume');
    expect(await screen.findByRole('textbox')).toHaveValue('second');
    fireEvent.click(screen.getByText('Check'));
    fireEvent.click(screen.getByText('Complete step'));
    await screen.findByText(/1\/9 steps done/);
    const after = (await storage.loadRecord(demo.id, demo.contentVersion))?.learningSnapshot;
    expect(after?.targetDrafts[id]).toEqual(before);
    expect(Object.values(after?.clozeRetries ?? {})).toMatchObject([
      { blankDrafts: [{ text: 'second' }] },
    ]);
  });

  it('persists recall drafts across save and exit, including an explicit clear', async () => {
    const storage = await openPractice('Paragraph recall · p1');
    const textarea = await screen.findByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Morning light' } });
    await follow('Save & exit');
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    await follow('Resume');
    const resumed = await screen.findByRole('textbox');
    expect(resumed).toHaveValue('Morning light');
    fireEvent.change(resumed, { target: { value: '' } });
    await follow('Save & exit');
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    await follow('Resume');
    expect(await screen.findByRole('textbox')).toHaveValue('');
    const record = await storage.loadRecord(demo.id, demo.contentVersion);
    expect(
      record?.learningSnapshot?.targetDrafts['demo-en-passage:recall-stub:p1']?.submission
        ?.recallText,
    ).toBe('');
  });

  it('does not restore a recall draft when retrying a completed target', async () => {
    await openPractice('Paragraph recall · p1');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Morning light' } });
    await follow('Save & exit');
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    await follow('Resume');
    const resumed = await screen.findByRole('textbox');
    expect(resumed).toHaveValue('Morning light');
    fireEvent.click(screen.getByText('Submit recall'));
    fireEvent.click(await screen.findByText('Recalled independently'));
    await screen.findByText(/1\/9 steps done/);
    const step = (await screen.findByText('Paragraph recall · p1')).closest('li');
    if (!step) throw new Error('missing recall step');
    fireEvent.click(within(step).getByRole('link', { name: 'Retry' }));
    expect(await screen.findByRole('textbox')).toHaveValue('');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'unfinished retry' } });
    await follow('Save & exit');
    await follow('Resume');
    expect(await screen.findByRole('textbox')).toHaveValue('unfinished retry');
    fireEvent.click(screen.getByText('Cannot recall'));
    fireEvent.click(screen.getByText('Confirm forgot'));
    await screen.findByText(/Morning light/);
    await follow('Back to route');
    const again = (await screen.findByText('Paragraph recall · p1')).closest('li');
    if (!again) throw new Error('missing recall step');
    fireEvent.click(within(again).getByRole('link', { name: 'Retry' }));
    expect(await screen.findByRole('textbox')).toHaveValue('');
  });

  it('persists ordering drafts across save and exit and resets them on retry', async () => {
    await openPractice('Paragraph order (full text)');
    await screen.findByText('Submit order');
    const cardOrder = () =>
      screen.getAllByRole('listitem').map((item) => item.querySelector('p')?.textContent ?? '');
    const initial = cardOrder();
    const first = screen.getAllByRole('listitem')[0];
    if (!first || !initial[0]) throw new Error('missing paragraph card');
    fireEvent.click(within(first).getByRole('button', { name: 'Move down' }));
    const moved = cardOrder();
    expect(moved).not.toEqual(initial);
    await follow('Save & exit');
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    await follow('Resume');
    await screen.findByText('Submit order');
    expect(cardOrder()).toEqual(moved);
    submitParagraphs();
    await screen.findByText(/1\/9 steps done/);
    const step = (await screen.findByText('Paragraph order (full text)')).closest('li');
    if (!step) throw new Error('missing paragraph order step');
    fireEvent.click(within(step).getByRole('link', { name: 'Retry' }));
    await screen.findByText('Submit order');
    expect(cardOrder()).toEqual(initial);
    const move = screen.getAllByRole('button', { name: 'Move down' })[0];
    if (!move) throw new Error('missing move button');
    fireEvent.click(move);
    await follow('Save & exit');
    await follow('Resume');
    await screen.findByText('Submit order');
    expect(cardOrder()).toEqual(moved);
  });

  it('reveals forgotten recall after confirmation and saves once before leaving', async () => {
    const storage = await openPractice('Paragraph recall · p1');
    fireEvent.click(await screen.findByText('Cannot recall'));
    expect(screen.queryByText(/Morning light/)).toBeNull();
    fireEvent.click(screen.getByText('Confirm forgot'));
    await screen.findByText(/Morning light/);
    expect(screen.queryByText('Recalled independently')).toBeNull();
    await follow('Back to route');
    await screen.findByText(/1\/9 steps done/);
    const record = await storage.loadRecord(demo.id, demo.contentVersion);
    expect(record?.recallResults).toMatchObject([{ finalOutcome: 'forgot' }]);
  });

  it('retries the pending recall before allowing a pause after a lost acknowledgement', async () => {
    const storage = create();
    const target = encodeURIComponent(demo.id + ':recall-stub:p1');
    window.history.pushState({}, '', '/articles/' + demo.id + '/learn/' + target + '?lang=en');
    render(<App storage={storage} />);
    fireEvent.click(await screen.findByText('Cannot recall'));
    const execute = storage.execute.bind(storage);
    const writes = vi.spyOn(storage, 'execute').mockImplementationOnce(async (command) => {
      await execute(command);
      throw new Error('lost acknowledgement');
    });
    fireEvent.click(screen.getByText('Confirm forgot'));
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Save & exit' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/Morning light/);
    expect(writes.mock.calls[1]).toEqual(writes.mock.calls[0]);
    expect(screen.getByRole('button', { name: 'Save & exit' })).toBeEnabled();
    expect((await storage.loadRecord(demo.id, demo.contentVersion))?.recallResults).toHaveLength(1);
  });

  it('does not charge forgotten recall again when saving and exiting', async () => {
    let now = Date.parse('2026-12-29T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const storage = create();
    window.history.pushState({}, '', '/?lang=en');
    render(<App storage={storage} />);
    await follow('Open paragraph 2');
    await follow('Learning route');
    fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await screen.findByText('Submit order');
    now += 30_000;
    submitParagraphs();
    await screen.findByText('Sentence order · p2');
    fireEvent.click(screen.getByRole('button', { name: 'Save & exit' }));
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    await follow('Resume');
    await screen.findByText('Submit order');
    await follow('Skip (no completion)');
    const step = (await screen.findByText('Paragraph recall · p1')).closest('li');
    if (!step) throw new Error('missing recall step');
    fireEvent.click(within(step).getByRole('link'));
    const forgot = await screen.findByText('Cannot recall');
    now += 60_000;
    fireEvent.click(forgot);
    fireEvent.click(screen.getByText('Confirm forgot'));
    await screen.findByText(/Morning light/);
    const settled = await storage.loadRecord(demo.id, demo.contentVersion);
    expect(settled?.learningSnapshot?.plan.budget.usedSeconds).toBe(90);
    now += 5_000;
    fireEvent.click(screen.getByRole('button', { name: 'Save & exit' }));
    await screen.findByRole('heading', { name: 'Memorize long passages, one step at a time' });
    const paused = await storage.loadRecord(demo.id, demo.contentVersion);
    expect(paused?.learningSnapshot?.plan.budget.usedSeconds).toBe(90);
    expect(paused?.learningSnapshot?.currentTargetId).toBe(
      settled?.learningSnapshot?.currentTargetId,
    );
    expect(paused?.recallResults).toHaveLength(1);
  });

  it('resumes the most recently practiced article across remounts, regardless of title', async () => {
    const storage = create();
    await openDemo(storage);
    submitParagraphs();
    await screen.findByText(/1\/9 steps done/);
    await goHome();
    await follow('Paste to import');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Z notes' } });
    fireEvent.change(screen.getByLabelText('Body'), {
      target: { value: 'One. Two.\n\nThree. Four.' },
    });
    fireEvent.click(screen.getByText('Preview segmentation'));
    fireEvent.click(await screen.findByText('Confirm save'));
    await follow('Z notes');
    await follow('Learning route');
    await follow('Continue');
    await screen.findByText('Submit order');
    submitParagraphs([/One\./, /Three\./]);
    await screen.findByText(/1\/7 steps done/);
    cleanup();
    window.history.pushState({}, '', '/?lang=zh');
    render(<App storage={storage} />);
    await follow('继续学习');
    await screen.findByText(/句子排序 · p/);
  });

  it.each([false, true])(
    'keeps both completions when another exercise opened before the first save committed (lost retry ack: %s)',
    async (loseAck) => {
      const storage = create();
      await openDemo(storage);
      const execute = storage.execute.bind(storage);
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const writes = vi
        .spyOn(storage, 'execute')
        .mockImplementation(execute)
        .mockImplementationOnce(async (command) => {
          await gate;
          return execute(command);
        });
      submitParagraphs();
      await screen.findByText('Saving…');
      await follow('Skip (no completion)');
      const step = (await screen.findByText('Sentence order · p3')).closest('li');
      if (!step) throw new Error('missing step');
      fireEvent.click(within(step).getByRole('link'));
      await screen.findByText('Submit order');
      await act(async () => {
        release();
        await writes.mock.results[0]?.value;
      });
      if (loseAck) {
        writes.mockImplementationOnce(execute).mockImplementationOnce(async (command) => {
          await execute(command);
          throw new Error('lost reconciled acknowledgement');
        });
      }
      submitParagraphs([/We take turns/, /I recite/]);
      if (loseAck) {
        await screen.findByRole('alert');
        fireEvent.click(screen.getByText('Submit order'));
        expect(writes.mock.calls[3]).toEqual(writes.mock.calls[2]);
      }
      await screen.findByText(/2\/9 steps done/);
      const record = await storage.loadRecord(demo.id, demo.contentVersion);
      expect(record?.learningSnapshot?.completedTargetIds).toHaveLength(2);
    },
  );

  it('enters first practice immediately without a background draft write', async () => {
    const storage = create();
    const writes = vi.spyOn(storage, 'execute');
    await openDemo(storage);
    expect(writes.mock.calls.map(([command]) => command.kind)).toEqual(['persist_record']);
    submitParagraphs();
    await screen.findByText(/1\/9 steps done/);
    expect(writes.mock.calls.map(([command]) => command.kind)).toEqual([
      'persist_record',
      'save_draft',
    ]);
  });

  it('replays a committed save after a lost acknowledgement without double progress', async () => {
    const storage = create();
    await openDemo(storage);
    const execute = storage.execute.bind(storage);
    const writes = vi
      .spyOn(storage, 'execute')
      .mockImplementation(execute)
      .mockImplementationOnce(async (command) => {
        await execute(command);
        throw new Error('lost acknowledgement');
      });
    submitParagraphs();
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Save & exit' })).toBeDisabled();
    fireEvent.click(screen.getByText('Submit order'));
    expect(writes.mock.calls[1]).toEqual(writes.mock.calls[0]);
    await screen.findByText(/1\/9 steps done/);
    const record = await storage.loadRecord(demo.id, demo.contentVersion);
    expect(record?.learningSnapshot?.completedTargetIds).toHaveLength(1);
  });
});
