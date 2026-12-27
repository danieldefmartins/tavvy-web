/** Deleting a card must never remove photos another card still shows. All data is fictional and in memory. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript');
const root = path.join(__dirname, '../..');
const compile = file => ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
function run(file, req = () => ({})) { const module = { exports: {} }; vm.runInNewContext(compile(file), { module, exports: module.exports, require: req, process: { env: {} }, console: { log() {}, warn() {}, error() {} } }); return module.exports; }
const media = run('lib/ecard/cardMedia.ts');
const url = name => `https://files.invalid/storage/v1/object/public/ecard-assets/u1/${name}`;
const original = { id: 'a', user_id: 'u1', profile_photo_url: url('me.jpg'), gallery_images: [{ url: url('work.jpg') }] };
function library(cards, fail = {}) {
  const log = [];
  const supabase = {
    from: () => { const q = { op: 'read', filters: {}, select() { return q; }, delete() { q.op = 'delete'; return q; }, eq(k, v) { q.filters[k] = v; return q; },
      single() { return Promise.resolve({ data: cards.find(c => c.id === q.filters.id) || null, error: null }); }, maybeSingle() { return q.single(); },
      then(done, no) { return Promise.resolve().then(() => {
        if (q.op === 'delete') { log.push('delete'); if (fail.delete) return { data: null, error: { message: 'no' } }; const i = cards.findIndex(c => c.id === q.filters.id); return { data: i < 0 ? [] : cards.splice(i, 1), error: null }; }
        return fail.others ? { data: null, error: { message: 'no' } } : { data: cards.filter(c => c.user_id === q.filters.user_id), error: null };
      }).then(done, no); } }; return q; },
    storage: { from: () => ({ remove: async paths => { log.push(...paths); return { error: null }; } }) },
  };
  return { log, api: run('lib/ecard.ts', name => name.includes('cardMedia') ? media : /supabase/i.test(name) ? { supabase } : {}) };
}
test('deleting a copy keeps the photos the original still shows', async () => {
  const { log, api } = library([{ ...original }, { ...original, id: 'b', banner_image_url: url('only-copy.jpg') }]);
  assert.equal(await api.deleteCard('b'), true); assert.deepEqual(log, ['delete', 'u1/only-copy.jpg']);
});
test('the last card using a photo removes it', async () => {
  const { log, api } = library([{ ...original }]); assert.equal(await api.deleteCard('a'), true); assert.deepEqual(log, ['delete', 'u1/me.jpg', 'u1/work.jpg']);
});
test('a failed delete or a failed check costs no photos', async () => {
  const first = library([{ ...original }], { delete: true }); assert.equal(await first.api.deleteCard('a'), false); assert.deepEqual(first.log, ['delete']);
  const second = library([{ ...original }], { others: true }); assert.equal(await second.api.deleteCard('a'), true); assert.deepEqual(second.log, ['delete']);
});
