import { createServer } from 'node:http';

import { CONTRACTS_VERSION } from '@recitini/contracts';
import { REVIEW_RULES_VERSION } from '@recitini/review';

const port = Number(process.env['PORT'] ?? 3001);

const server = createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        ok: true,
        contractsVersion: CONTRACTS_VERSION,
        reviewRulesVersion: REVIEW_RULES_VERSION,
      }),
    );
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(port, () => {
  console.log(`Recitini API listening on http://localhost:${String(port)}`);
});
