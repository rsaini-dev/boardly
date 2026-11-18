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

  const N = Number(process.env.ISSUE_COUNT ?? 20);
  const results = await Promise.all(
    Array.from({ length: N }, (_, i) =>
      fetch(`${BASE}/projects/${project.id}/issues`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: `Race test ${i + 1}` }),
      }).then(async (r) => ({ status: r.status, body: await r.json() })),
    ),
  );

  const statuses = {};
  for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
  console.log('Status counts:', statuses);

  const keys = results.filter((r) => r.status === 201).map((r) => r.body.key);
  console.log(`Unique keys: ${new Set(keys).size} of ${keys.length}`);
  console.log(keys.sort().join(', '));
}

main().catch(console.error);