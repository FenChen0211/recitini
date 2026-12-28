import { CONTRACTS_VERSION } from '@recitini/contracts';

import './App.css';

export function App() {
  return (
    <main className="shell">
      <p className="eyebrow">Recitini</p>
      <h1>Memorize long passages, one step at a time.</h1>
      <p className="lede">
        Project scaffold is ready. Learning flows, storage, and review scheduling will land in
        follow-up PRs.
      </p>
      <p className="meta">contracts {CONTRACTS_VERSION}</p>
    </main>
  );
}
