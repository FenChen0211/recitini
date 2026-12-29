# Statistics (A5.1 wireframe)

Statistics wireframe covering streak, cumulative effective time, independent paragraphs, the last 30-day calendar, accuracy trend, hint dependency, article mastery, paragraph heat map, empty state, and bilingual UI.

- **Port:** `stats-source.ts` defines `StatisticsDataSource` (`loadSnapshot(): Promise<StatisticsPageSnapshot>`) and the empty snapshot/source used when no real aggregates exist yet.
- **Preview mock:** `mock-stats.ts` is loaded only in Vite dev/preview (and tests), behind `resolveStatisticsSource()`. Production builds drop the mock chunk and fall back to the empty source until B5.
- **Preview empty state:** open `/stats?lang=en&statsEmpty=1` in dev/preview to inspect the empty state.
- **View helpers:** `stats-view.ts` formats durations/percentages, weekly trend buckets, weak-paragraph selection, and heat-map state labels.
- **Out of scope:** B5 real aggregates; replace the source in `resolveStatisticsSource()` without rewriting `StatsPage.tsx`.
