const BASE = 'http://localhost:3000/api';

async function main() {
  const login = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@boardly.dev', password: 'Password123!' }),
  });
  const { accessToken } = await login.json();
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  };

  const projects = await (await fetch(`${BASE}/projects`, { headers })).json();
  const project = projects.find((p) => p.key === 'BRD');
  const url = `${BASE}/projects/${project.id}/issues/3/status`;

  // Issue #3 starts as in_progress. Half the requests want in_review, half want todo.
  const targets = Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? 'in_review' : 'todo'));
  const results = await Promise.all(
    targets.map((status) =>
      fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ status }) }).then(
        (r) => ({ target: status, code: r.status }),
      ),
    ),
  );

  const counts = {};
  for (const r of results) counts[r.code] = (counts[r.code] ?? 0) + 1;
  console.log('Status counts:', counts);
  console.log(results.map((r) => `${r.target}:${r.code}`).join('  '));
}

main().catch(console.error);