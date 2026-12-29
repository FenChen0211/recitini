import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UiLanguageProvider } from '../../i18n/UiLanguageContext.js';
import { StatsPage } from './StatsPage.js';
import { createMockStatisticsSource, createPreviewStatisticsSource } from './mock-stats.js';
import { createEmptyStatisticsSnapshot, type StatisticsDataSource } from './stats-source.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderStats(source: StatisticsDataSource, path = '/stats?lang=en') {
  window.history.pushState({}, '', path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UiLanguageProvider>
        <Routes>
          <Route path="/stats" element={<StatsPage source={source} />} />
          <Route path="/" element={<p>home</p>} />
        </Routes>
      </UiLanguageProvider>
    </MemoryRouter>,
  );
}

describe('StatsPage (A5.1 wireframe)', () => {
  it('shows overview, 30-day calendar, trends, article mastery and weak heat map in English', async () => {
    const source = createMockStatisticsSource(false, new Date(2026, 11, 29, 12));
    renderStats(source);

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      'Learning statistics',
    );
    expect(
      screen.getByText('Preview sample data: wireframe demo only, not real learning history.'),
    ).toBeTruthy();
    expect(screen.getByText('6 days')).toBeTruthy();
    expect(screen.getByText('4h 08m')).toBeTruthy();
    expect(screen.getByText('Paragraphs recalled independently').parentElement).toHaveTextContent(
      '7',
    );
    expect(screen.getByText('Last 30 days')).toBeTruthy();
    expect(document.querySelectorAll('.calendar-day')).toHaveLength(30);
    expect(document.querySelectorAll('.calendar-day[aria-label*="2026-12-29"]').length).toBe(1);
    expect(screen.getByText('Accuracy trend')).toBeTruthy();
    expect(screen.getByText(/Average accuracy/)).toBeTruthy();
    expect(screen.getByText('Hint dependency rate')).toBeTruthy();
    expect(screen.getByText(/Average hint dependency/)).toBeTruthy();
    expect(screen.getByText('Article mastery')).toBeTruthy();
    expect(screen.getAllByText('Paragraph p2').length).toBeGreaterThan(0);
    expect(screen.getByText('Weak paragraphs to focus on')).toBeTruthy();
    expect(screen.getAllByText('Needs practice').length).toBeGreaterThan(0);
    expect(screen.getByText(/2 due for review today/)).toBeTruthy();
  });

  it('renders the empty state when no history exists', async () => {
    renderStats(createMockStatisticsSource(true));
    expect(await screen.findByText('No learning history yet')).toBeTruthy();
    expect(screen.getByText(/Once you start practicing/)).toBeTruthy();
    expect(screen.queryByText('Learning overview')).toBeNull();
  });

  it('switches between Chinese and English without changing data', async () => {
    const source = createMockStatisticsSource(false, new Date(2026, 11, 29, 12));
    renderStats(source, '/stats?lang=zh');
    expect(await screen.findByText('学习统计')).toBeTruthy();
    expect(screen.getByText('连续学习')).toBeTruthy();
    expect(screen.getByText('最近 30 天学习日历')).toBeTruthy();
    expect(screen.getByText('正确率变化趋势')).toBeTruthy();
    expect(screen.getByText('提示依赖率')).toBeTruthy();
    expect(screen.getByText('文章掌握情况')).toBeTruthy();
    expect(screen.getByText('段落薄弱热力图')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '英文界面' }));
    expect(await screen.findByText('Learning statistics')).toBeTruthy();
    expect(screen.getByText('Last 30 days')).toBeTruthy();
  });

  it('retries after a data source failure', async () => {
    let attempts = 0;
    const source: StatisticsDataSource = {
      loadSnapshot: () => {
        attempts += 1;
        if (attempts === 1) {
          return Promise.reject(new Error('offline'));
        }
        return Promise.resolve(createEmptyStatisticsSnapshot());
      },
    };
    renderStats(source);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load statistics.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No learning history yet')).toBeTruthy();
    expect(attempts).toBe(2);
  });

  it('shows the empty state when preview empty query flag is set', async () => {
    window.history.pushState({}, '', '/stats?lang=en&statsEmpty=1');
    const source = createPreviewStatisticsSource(new Date(2026, 11, 29, 12));
    renderStats(source);
    expect(await screen.findByText('No learning history yet')).toBeTruthy();
  });
});
