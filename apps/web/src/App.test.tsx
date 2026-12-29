import 'fake-indexeddb/auto';
import { act, fireEvent, cleanup, render, waitFor, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createIndexedDbLearnerStorage,
  createMemoryLearnerStorage,
} from './adapters/storage/index.js';
import { App } from './App';
import {
  readImportDraft,
  writeImportDraft,
  clearImportDraft,
} from './features/library/import-draft.js';

describe('App (A1 library shell)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    clearImportDraft();
  });

  it('renders English home with paragraph-two demo link', () => {
    window.history.pushState({}, '', '/?lang=en');
    const storage = createMemoryLearnerStorage();
    render(<App storage={storage} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/memorize long passages/i);
    const openP2 = screen.getByRole('link', { name: /open paragraph 2/i });
    expect(openP2.getAttribute('href')).toContain('paragraph=p2');
    expect(openP2.getAttribute('href')).toContain('lang=en');
  });

  it('opens the statistics wireframe from the home entry', async () => {
    window.history.pushState({}, '', '/?lang=en');
    const storage = createMemoryLearnerStorage();
    render(<App storage={storage} />);
    fireEvent.click(screen.getByRole('link', { name: 'Statistics' }));
    expect(await screen.findByRole('heading', { name: 'Learning statistics' })).toBeTruthy();
    expect(await screen.findByText('Learning overview')).toBeTruthy();
    expect(document.querySelectorAll('.calendar-day')).toHaveLength(30);
  });

  it('retries a failed library read without reporting an empty library', async () => {
    window.history.pushState({}, '', '/?lang=en');
    const storage = createMemoryLearnerStorage();
    vi.spyOn(storage, 'listArticles').mockRejectedValueOnce(new Error('offline'));
    render(<App storage={storage} />);
    expect(screen.queryByText(/No articles yet/)).toBeNull();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/No articles yet/);
  });

  it('keeps unsaved text through a language switch and imports it despite blocked session storage', async () => {
    window.history.pushState({}, '', '/import?lang=en');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<App storage={createMemoryLearnerStorage()} />);
    fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Hello.' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByText('Back to home'));
    fireEvent.click(screen.getByText('中文界面'));
    fireEvent.click(screen.getByText('粘贴导入'));
    expect(screen.getByLabelText('正文')).toHaveValue('Hello.');
    fireEvent.click(screen.getByText('预览切分'));
    await screen.findByText('Hello.');
    fireEvent.click(screen.getByText('确认保存'));
    await screen.findByText(/1 段 · /);
    fireEvent.click(screen.getByText('英文界面'));
    await screen.findByText(/1 paragraph · /);
  });

  it('does not clear a newer draft or redirect when a previous save finishes', async () => {
    writeImportDraft({ title: 'old', bodyText: 'first', bodyLanguage: 'en' });
    window.history.pushState({}, '', '/import/preview?lang=en');
    const storage = createMemoryLearnerStorage();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const execute = storage.execute.bind(storage);
    vi.spyOn(storage, 'execute').mockImplementation(async (command) => {
      await pending;
      return execute(command);
    });
    render(<App storage={storage} />);
    fireEvent.click(screen.getByText('Confirm save'));
    act(() => {
      window.history.pushState({}, '', '/import?lang=en');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    fireEvent.change(await screen.findByLabelText('Body'), { target: { value: 'second' } });
    await act(async () => {
      finish();
      await pending;
    });
    await waitFor(async () => {
      expect(await storage.listArticles()).toHaveLength(1);
    });
    expect(readImportDraft()?.bodyText).toBe('second');
    expect(screen.getByLabelText('Body')).toHaveValue('second');
  });

  it('shares a pending save when Back and Preview reopen the unchanged draft', async () => {
    writeImportDraft({ title: 'Only once', bodyText: 'first', bodyLanguage: 'en' });
    window.history.pushState({}, '', '/import?lang=en');
    const storage = createMemoryLearnerStorage();
    const execute = storage.execute.bind(storage);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const writes = vi.spyOn(storage, 'execute').mockImplementation(async (command) => {
      await pending;
      return execute(command);
    });
    render(<App storage={storage} />);
    fireEvent.click(screen.getByText('Preview segmentation'));
    fireEvent.click(await screen.findByText('Confirm save'));
    act(() => {
      window.history.back();
    });
    fireEvent.click(await screen.findByText('Preview segmentation'));
    await screen.findByText('Segmentation preview');
    const confirm = screen.getByRole('button', { name: /saving|confirm save/i });
    fireEvent.click(confirm);
    expect(writes).toHaveBeenCalledTimes(1);
    expect(confirm).toBeDisabled();
    await act(async () => {
      finish();
      await pending;
    });
    await screen.findByRole('link', { name: 'Only once' });
    expect(await storage.listArticles()).toHaveLength(1);
    expect(readImportDraft()).toBeNull();
  });

  it('retries the same command after a lost save acknowledgement', async () => {
    writeImportDraft({ title: 'Retry me', bodyText: 'first', bodyLanguage: 'en' });
    window.history.pushState({}, '', '/import/preview?lang=en');
    const storage = createMemoryLearnerStorage();
    const execute = storage.execute.bind(storage);
    const writes = vi
      .spyOn(storage, 'execute')
      .mockImplementation(execute)
      .mockImplementationOnce(async (command) => {
        await execute(command);
        throw new Error('lost acknowledgement');
      });
    render(<App storage={storage} />);
    fireEvent.click(screen.getByText('Confirm save'));
    await screen.findByText(/Save failed/);
    await waitFor(() => {
      expect(screen.getByText('Confirm save')).toBeEnabled();
    });
    fireEvent.click(screen.getByText('Confirm save'));
    await waitFor(() => {
      expect(writes).toHaveBeenCalledTimes(2);
    });
    expect(writes.mock.calls[1]?.[0].operationId).toEqual(writes.mock.calls[0]?.[0].operationId);
    await screen.findByText('Your library');
    expect(await storage.listArticles()).toHaveLength(1);
    expect(writes.mock.calls[1]).toEqual(writes.mock.calls[0]);
  });

  describe.each([
    { name: 'memory', create: createMemoryLearnerStorage },
    {
      name: 'indexeddb',
      create: () => createIndexedDbLearnerStorage('import-' + crypto.randomUUID()),
    },
  ])('edited retries ($name)', ({ create }) => {
    it.each(['before commit', 'after commit', 'concurrent edit'])(
      'keeps one article on failure %s',
      async (scenario) => {
        writeImportDraft({ title: 'Original', bodyText: 'First.', bodyLanguage: 'en' });
        window.history.pushState({}, '', '/import/preview?lang=en');
        const storage = create();
        const execute = storage.execute.bind(storage);
        const writes = vi
          .spyOn(storage, 'execute')
          .mockImplementation(execute)
          .mockImplementationOnce(async (command) => {
            if (scenario !== 'before commit') await execute(command);
            throw new Error('interrupted');
          });
        render(<App storage={storage} />);
        fireEvent.click(screen.getByText('Confirm save'));
        await screen.findByText(/Save failed/);
        const first = writes.mock.calls[0]?.[0];
        if (first?.kind !== 'persist_record') throw new Error('missing import');
        const { id, contentVersion } = first.record.article;
        if (scenario === 'concurrent edit') {
          const record = await storage.loadRecord(id, contentVersion);
          if (!record) throw new Error('missing record');
          expect(
            (
              await execute({
                ...first,
                operationId: 'other',
                progressVersion: record.progressVersion,
                record: { ...record, article: { ...record.article, title: 'Changed elsewhere' } },
              })
            ).ok,
          ).toBe(true);
        }
        fireEvent.click(screen.getByText('Back to edit'));
        fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Corrected' } });
        fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Second.' } });
        fireEvent.click(screen.getByText('Preview segmentation'));
        await screen.findByText('Second.');
        fireEvent.click(screen.getByText('Confirm save'));
        if (scenario === 'concurrent edit') {
          await screen.findByRole('alert');
          expect(readImportDraft()?.title).toBe('Corrected');
        } else {
          await screen.findByRole('link', { name: 'Corrected' });
        }
        const articles = await storage.listArticles();
        expect(articles).toHaveLength(1);
        expect(articles[0]?.id).toBe(id);
        expect(articles[0]?.title).toBe(
          scenario === 'concurrent edit' ? 'Changed elsewhere' : 'Corrected',
        );
      },
    );
  });
});
