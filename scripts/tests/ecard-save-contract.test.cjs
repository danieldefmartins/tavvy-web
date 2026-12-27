const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../../lib/ecard.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
/** Real local helpers, never a network client. */
function pure(name) {
 const module = { exports: {} }, code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../lib', name + '.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
 vm.runInNewContext(code, { module, exports: module.exports, require(dep) { throw new Error('Unexpected dependency: '+dep); }, Math, Date, console: { error() {}, warn() {}, log() {} } });
 return module.exports;
}
function api(client) {
 const module = { exports: {} };
 vm.runInNewContext(compiled, { module, exports: module.exports, require(name) {
  if (name === './supabaseClient') return { supabase: client };
  if (name === '../config/reservedUsernames') return { isReservedUsername: () => false };
  if (name.startsWith('./ecard/')) return pure(name);
  throw new Error('Unexpected dependency: '+name);
 }, console: { error() {}, warn() {}, log() {} }, Date, Math, setTimeout });
 return module.exports;
}
function readClient(result, calls) {
 const query = {};
 for (const name of ['select','eq','order','update']) query[name] = (...args) => { calls.push([name,...args]);return query; };
 query.then = (ok, bad) => Promise.resolve(result).then(ok,bad);
 query.single = () => Promise.resolve(result);
 return { from: table => { calls.push(['from',table]); return query; } };
}
test('saving preserves link identity, order, inactive state and values through the atomic RPC', async () => {
 const calls = [];
 const client = { from() { throw new Error('Non-atomic table write attempted'); }, async rpc(name,args) { calls.push([name,JSON.parse(JSON.stringify(args))]); return { error: null }; } };
 const links = [{ id:'e932d4ef-6c6c-4a11-931b-3427d16c5881', platform:'phone', title:'Call me', url:'tel:+15555550100', value:'+15555550100', icon:'call', sort_order:9, is_active:false, clicks:12, card_id:'card' }];
 links.push({ id:'1906a0fb-90f1-4b85-9c45-74d949a8fb5f', platform:'website', url:'', value:'https://example.invalid/old', is_active:null });
 const original=JSON.stringify(links);
 assert.equal(await api(client).saveCardLinks('card',links),true);
 assert.equal(calls[0][0],'replace_ecard_links');
 const saved=calls[0][1].p_links[0];
 assert.equal(saved.id,links[0].id);assert.equal(saved.is_active,false);assert.equal(saved.value,'+15555550100');assert.equal(saved.sort_order,0);
 assert.equal('card_id' in saved,false);assert.equal('clicks' in saved,false);assert.equal(JSON.stringify(links),original);
 assert.equal(calls[0][1].p_links[1].url,'','an explicit cleared URL must not revive the old value');
 assert.equal(calls[0][1].p_links[1].is_active,false,'legacy hidden links must remain hidden');
});
test('RPC failure is reported without a destructive delete/insert fallback', async () => {
 let rpcCalls=0;
 const client={ from(){throw new Error('Destructive fallback attempted');}, async rpc(){rpcCalls++;return {error:{message:'forced failure'}};} };
 assert.equal(await api(client).saveCardLinks('card',[]),false);assert.equal(rpcCalls,1);
});
test('strict editor link loading preserves inactive links and rejects read failure', async () => {
 const calls=[],client=result=>({rpc:async(name,args)=>{calls.push([name,args.p_include_inactive]);return result;}});
 await assert.rejects(()=>api(client({data:null,error:{message:'offline'}})).getCardLinks('card',{includeInactive:true,throwOnError:true}),/could not be loaded/);
 assert.equal((await api(client({data:[],error:null})).getCardLinks('card')).length,0);
 assert.deepEqual(calls,[['get_ecard_links_v1',true],['get_ecard_links_v1',false]]);
});
test('publish/unpublish cannot report success for an update that changed no owned row', async () => {
 assert.equal(await api(readClient({data:null,error:null},[])).publishCard('card','my-card'),false);
 assert.equal(await api(readClient({data:null,error:null},[])).unpublishCard('card'),false);
 assert.equal(await api(readClient({data:{id:'card',slug:'my-card',is_published:true},error:null},[])).publishCard('card','my-card'),true);
 assert.equal(await api(readClient({data:{id:'card',is_published:false},error:null},[])).unpublishCard('card'),true);
});

test('a card is still created when its address is taken, and never retries other failures', async () => {
 const make = results => { const tried = []; return { tried, client: { from: () => ({ insert(row) { tried.push(row.slug); return { select: () => ({ single: async () => results.shift() }) }; } }) } }; };
 const taken = make([{ data: null, error: { code: '23505' } }, { data: { id: 'new' }, error: null }]);
 assert.equal((await api(taken.client).createCard({ slug: 'jordanrivera' })).id, 'new');
 assert.equal(taken.tried[0], 'jordanrivera'); assert.match(taken.tried[1], /^jordanrivera-[a-z0-9]{4}$/);
 const denied = make([{ data: null, error: { code: '42501' } }]);
 assert.equal(await api(denied.client).createCard({ slug: 'jordanrivera' }), null); assert.equal(denied.tried.length, 1);
});
test('names in any language become a usable address', () => {
 const { generateSlug } = api({});
 assert.equal(generateSlug('José Ávila'), 'joseavila'); assert.equal(generateSlug('Łukasz Straße'), 'lukaszstrasse');
 for (const name of ['山田太郎', 'محمد', '', '🎉']) assert.match(generateSlug(name), /^card-[a-z0-9]{4}$/);
 assert(generateSlug('a'.repeat(80)).length <= 30);
});
