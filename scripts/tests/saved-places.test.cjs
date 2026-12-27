const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.join(__dirname, '../..');
const load = file => { const m = { exports: {} }; new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)(m, m.exports, name => load(path.join('lib', name.replace('./', '') + '.ts'))); return m.exports; };
const db = (tables, log = [], rpc = {}) => ({ rpc: async name => rpc[name] || { data: null, error: { code: 'PGRST202' } }, from: table => { const q = { select: () => q, eq: (k, v) => { log.push(`${table}.${k}=${v}`); return q; }, in: () => q, order: () => q, limit: () => q, delete: () => { log.push(`delete ${table}`); return q; }, insert: row => { log.push(`insert ${table} ${JSON.stringify(row)}`); return q; }, then: (ok, no) => Promise.resolve({ data: [], error: null, ...tables[table] }).then(ok, no) }; return q; } });
const place = { id: 'p1', name: 'Modern Pastry', tavvy_category: 'food', tavvy_subcategory: 'ice_cream', city: 'Boston', region: 'MA', photos: [{ url: 'https://x/y.jpg' }] };
test('saved places come from both lists once, newest first', async () => {
  const { listSavedPlaces } = load('lib/savedPlaces.ts');
  const rows = await listSavedPlaces(db({ saved_places: { data: [{ id: 'a', place_id: 'p1', created_at: '2026-02-01' }] }, user_favorites: { data: [{ id: 'b', place_id: 'p1', created_at: '2026-01-01' }] }, saved_external_places: { data: [{ id: 'c', external_id: 'fsq:1', place_name: 'Cafe', category: 'coffee_shop', city: null, region: 'MA', created_at: '2026-03-01' }] }, places: { data: [place] } }), 'u');
  assert.deepEqual(rows.map(row => [row.name, row.category, row.where, row.photo]), [['Cafe', 'Coffee shop', 'MA', null], ['Modern Pastry', 'Ice cream', 'Boston, MA', 'https://x/y.jpg']]);
});
test('a failed read is an error, never an empty list', async () => { await assert.rejects(load('lib/savedPlaces.ts').listSavedPlaces(db({ saved_places: { data: null, error: { code: 'x' } } }), 'u')); });
test('removing clears both lists and saving twice is fine', async () => {
  const lib = load('lib/savedPlaces.ts'), log = [];
  await lib.removeSavedPlace(db({}, log), 'u', 'p1'); assert.equal(log.filter(line => line.startsWith('delete')).length, 2);
  await lib.savePlace(db({ saved_places: { error: { code: '23505' } } }), 'u', 'p1');
});
test('unknown review list keeps the count instead of saying there are none', async () => {
  const { loadMyReviews } = load('lib/myReviews.ts');
  assert.deepEqual(await loadMyReviews(db({}, [], { get_my_place_review_count: { data: 4, error: null } })), { total: 4, reviews: null });
});
test('review history accepts real place ids', () => {
  const source = fs.readFileSync(path.join(root, 'pages/api/place/[id]/reviews.ts'), 'utf8'), pattern = source.match(/isUuid = \(id: string\) => (\/.*\/i)/)[1];
  assert.ok(new RegExp(pattern.slice(1, -2), 'i').test('368231ed-b7a6-42b2-a6c0-68bd9ed72d00'));
});
test('a failed review count is an error, not zero', async () => { const { loadMyReviews } = load('lib/myReviews.ts'); for (const answer of [{ data: null, error: { code: 'x' } }, { data: null, error: null }]) await assert.rejects(loadMyReviews(db({}, [], { get_my_place_review_count: answer })), error => !!error); });
