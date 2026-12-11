// Quick end-to-end walkthrough of the REST API. Start the server first (npm start), then: npm run demo
const BASE = process.env.BASE_URL || 'http://localhost:3000';

async function call(label, method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  console.log(`\n--- ${label}\n${method} ${path} -> ${res.status}`);
  console.log(JSON.stringify(data, null, 2));
  return data;
}

(async () => {
  const suffix = Date.now().toString(36);
  const email = `demo_${suffix}@example.com`;
  const password = 'supersecret123';

  await call('Signup', 'POST', '/api/auth/signup', { username: `demo_${suffix}`, email, password });
  await call('Login with wrong password', 'POST', '/api/auth/login', { email, password: 'nope-nope-nope' });
  const login = await call('Login', 'POST', '/api/auth/login', { email, password });

  await call('Notes WITHOUT token (should be blocked)', 'GET', '/api/notes');
  await call('Notes with a fake token', 'GET', '/api/notes', null, 'abc.def.ghi');

  const created = await call('Create note', 'POST', '/api/notes', { title: 'First note', content: 'Hello from the demo' }, login.token);
  await call('List my notes', 'GET', '/api/notes', null, login.token);
  await call('Update note', 'PUT', `/api/notes/${created.note.id}`, { content: 'Edited content' }, login.token);
  await call('Admin route as normal user (should be 403)', 'GET', '/api/admin/users', null, login.token);
  await call('Delete note', 'DELETE', `/api/notes/${created.note.id}`, null, login.token);
})();
