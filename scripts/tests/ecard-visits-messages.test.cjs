/** Visits, contact-form messages and framed forms. Everything is in memory: no network, no writes. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.join(__dirname, '../..');
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid', SUPABASE_SERVICE_ROLE_KEY: 'fixture-service', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-public' });
function run(file, req = () => ({})) { const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, module = { exports: {} }; new Function('module', 'exports', 'require', code)(module, module.exports, req); return module.exports; }
const count = run('lib/ecard/countOnce.ts'), forms = run('lib/ecard/formBlock.ts'), embed = run('lib/ecard/formEmbed.ts'), when = run('lib/timeAgo.ts');
const cardId = '77000300-0000-4000-8000-000000000016', owner = 'owner', browser = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari';
function world({ card = {}, busyTimes = 0, broken = false } = {}) {
  const row = { id: cardId, user_id: owner, is_published: true, view_count: 4, form_block: { formType: 'native', enabled: true }, ...card }, saved = [];
  let clashes = busyTimes;
  const from = table => { const q = { table, op: 'read', f: {} };
    for (const name of ['select', 'order', 'limit']) q[name] = () => q;
    q.eq = q.is = (key, value) => { q.f[key] = value; return q; }; q.update = body => { q.op = 'update'; q.body = body; return q; }; q.insert = body => { q.op = 'insert'; q.body = body; return q; }; q.maybeSingle = () => q;
    q.then = (done, no) => Promise.resolve().then(() => {
      if (broken) return { data: null, error: { message: 'down' } };
      if (table === 'form_submissions') { if (q.op === 'insert') { saved.push(q.body); return { error: null }; } return { data: saved.map((item, i) => ({ id: String(i), ...item })), error: null }; }
      if (q.op === 'update') { if (clashes-- > 0) row.view_count++; if (row.view_count !== q.f.view_count) return { data: [], error: null }; Object.assign(row, q.body); return { data: [{ id: row.id }], error: null }; }
      return { data: q.f.is_published && !row.is_published ? null : row, error: null };
    }).then(done, no); return q; };
  const createClient = () => ({ from, auth: { getUser: async token => ({ data: { user: token === 'bad' ? null : { id: token } } }) } });
  const req = name => name.includes('supabase') ? { createClient } : name.includes('countOnce') ? count : name.includes('formBlock') ? forms : {};
  const call = async (file, request) => { const out = { status: 0, body: null }; await run(file, req).default({ headers: { 'user-agent': browser }, query: {}, socket: {}, ...request, headers: { 'user-agent': browser, ...request.headers } }, { setHeader() {}, status(value) { out.status = value; return this; }, json(value) { out.body = value; return this; } }); return out; };
  return { row, saved, call };
}
const visit = 'pages/api/ecard/visit.ts', form = 'pages/api/ecard/form.ts';
test('a real visit counts once, even when another visitor lands at the same moment', async () => {
  const quiet = world(); assert.equal((await quiet.call(visit, { method: 'POST', body: { cardId } })).body.counted, true); assert.equal(quiet.row.view_count, 5);
  const busy = world({ busyTimes: 2 }); await busy.call(visit, { method: 'POST', body: { cardId } }); assert.equal(busy.row.view_count, 7);
});
test('the owner, link previews and private cards are not visits', async () => {
  const w = world(); assert.equal((await w.call(visit, { method: 'POST', body: { cardId }, headers: { authorization: 'Bearer owner' } })).body.counted, false);
  assert.equal((await w.call(visit, { method: 'POST', body: { cardId }, headers: { 'user-agent': 'WhatsApp/2.0' } })).body.counted, false); assert.equal(w.row.view_count, 4);
  const draft = world({ card: { is_published: false } }); assert.equal((await draft.call(visit, { method: 'POST', body: { cardId } })).body.counted, false); assert.equal(draft.row.view_count, 4);
  assert.equal((await w.call(visit, { method: 'POST', body: { cardId: 'x' } })).status, 400);
});
test('a contact-form message is kept and only its owner can read it', async () => {
  const w = world(); assert.equal((await w.call(form, { method: 'POST', body: { cardId, values: { Name: ' Sam ', Message: 'Hello', Empty: '', Odd: { a: 1 } } } })).status, 200);
  assert.deepEqual(w.saved[0].form_data, { Name: 'Sam', Message: 'Hello' });
  assert.equal((await w.call(form, { method: 'GET', query: { cardId } })).status, 401); assert.equal((await w.call(form, { method: 'GET', query: { cardId }, headers: { authorization: 'Bearer someone' } })).status, 403);
  assert.deepEqual((await w.call(form, { method: 'GET', query: { cardId }, headers: { authorization: 'Bearer owner' } })).body.messages[0].values, { Name: 'Sam', Message: 'Hello' });
});
test('empty, switched-off and failed forms never claim success', async () => {
  assert.equal((await world().call(form, { method: 'POST', body: { cardId, values: {} } })).status, 400);
  assert.equal((await world({ card: { form_block: { enabled: false } } }).call(form, { method: 'POST', body: { cardId, values: { a: 'b' } } })).status, 404);
  assert.equal((await world({ broken: true }).call(form, { method: 'POST', body: { cardId, values: { a: 'b' } } })).status, 500);
});
test('outside forms are always framed and never run inside Tavvy', () => {
  assert.deepEqual(embed.framePastedForm('<iframe src="https://forms.invalid/x?a=1&amp;b=2"></iframe><script src="https://forms.invalid/a.js"></script>'), { src: 'https://forms.invalid/x?a=1&b=2' });
  assert.deepEqual(embed.framePastedForm('<img src=x onerror=alert(1)>'), { srcDoc: '<img src=x onerror=alert(1)>' });
  assert.deepEqual(embed.framePastedForm('<iframe src="javascript:alert(1)">'), { srcDoc: '<iframe src="javascript:alert(1)">' }); assert.equal(embed.safeEmbedUrl('javascript:alert(1)'), ''); assert.equal(embed.framePastedForm(' '), null);
  const card = fs.readFileSync(path.join(root, 'components/ecard/PublicCardView.tsx'), 'utf8'); assert(!/__html:\s*cardData/.test(card)); assert(!card.includes('allow-same-origin'));
});
test('times read naturally in each language', () => {
  const now = Date.parse('2026-12-26T12:00:00Z'); assert.equal(when.timeAgo('2026-12-26T11:55:00Z', 'en', now), '5 minutes ago'); assert.equal(when.timeAgo('2026-12-25T12:00:00Z', 'es', now), 'ayer'); assert.equal(when.timeAgo('nope', 'en', now), '');
});
