const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const cache = {};
function load(name) {
  if (cache[name]) return cache[name];
  const exports = cache[name] = {};
  const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib', `${name}.ts`), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('exports', 'require', js)(exports, request => load(request.slice(2)));
  return exports;
}
const { buildPlaceEvidence } = load('placeEvidence');
const { buildPlaceReviewSummary } = load('placeReviewSummary');
const { buildPlaceAnswer, placeNoun } = load('placeAnswer');

const now = new Date('2026-12-26T12:00:00Z');
const S = (category, slug, label) => ({ category, slug, label });
const espresso = S('good', 'cafe_amazing_coffee', 'Amazing Coffee'), pastry = S('good', 'cafe_great_pastries', 'Great Pastries');
const calm = S('vibe', 'cafe_vibe_quiet', 'Quiet'), busy = S('vibe', 'cafe_vibe_bustling', 'Bustling'), wineBar = S('vibe', 'bar_vibe_wine', 'Wine Bar');
const work = S('good', 'cafe_quiet_for_work', 'Perfect for Work'), seats = S('headsup', 'cafe_limited_seating', 'Limited Seating'), wifi = S('headsup', 'cafe_weak_wifi', 'Weak WiFi');
const poisoning = S('headsup', 'restaurant_food_safety', 'Food Safety Concern');
const visit = (id, daysAgo, ...signals) => ({ reviewId: `r-${id}`, userId: `u-${id}`, visitedAt: new Date(now - daysAgo * 86400000).toISOString(), signals });
const many = (count, start, daysAgo, ...signals) => Array.from({ length: count }, (_, i) => visit(start + i, daysAgo, ...signals));
const answer = (visits, subject = 'cafe') => buildPlaceReviewSummary(buildPlaceEvidence(visits, subject, now), subject).answer;
const fact = (result, kind) => result.facts.find(item => item.kind === kind)?.topic;
const need = (result, id) => result.needs.find(item => item.id === id);

test('the sentence and facts come only from what people said', () => {
  const result = answer([...many(8, 0, 10, espresso, calm, work), ...many(4, 100, 5, espresso, seats)]);
  assert.equal(result.sentence, 'A quiet coffee shop for working.');
  assert.deepEqual([fact(result, 'known').label, fact(result, 'known').count], ['Amazing Coffee', 12]);
  assert.equal(fact(result, 'feels').label, 'Quiet');
  assert.equal(fact(result, 'care').label, 'Limited Seating');
  assert.equal(result.people, 12);
});

test('one new review changes the numbers, and removing it changes them back', () => {
  const before = many(10, 0, 10, espresso, calm);
  const after = [...before, visit(99, 0, espresso, calm, seats)];
  assert.equal(fact(answer(before), 'known').count, 10);
  assert.equal(fact(answer(after), 'known').count, 11);
  assert.equal(answer(after).people, 11);
  assert.equal(fact(answer(before), 'care'), undefined);
  assert.equal(fact(answer(after), 'care').label, 'Limited Seating');
  assert.deepEqual(answer(after.slice(0, 10)), answer(before));
});

test('fewer than ten people never gets a sentence, a yes or a careful', () => {
  const result = answer(many(9, 0, 3, espresso, calm, work, seats));
  assert.equal(result.early, true);
  assert.equal(result.sentence, undefined);
  assert(result.needs.every(item => ['early', 'unknown'].includes(item.verdict)));
  assert.equal(answer(many(10, 0, 3, espresso, calm, work, seats)).early, false);
});

test('a new word takes the top spot only when it leads by two people', () => {
  const calmFirst = many(10, 0, 60, espresso, calm);
  assert.equal(fact(answer([...calmFirst, ...many(11, 50, 5, busy)]), 'feels').label, 'Quiet');
  assert.equal(fact(answer([...calmFirst, ...many(12, 50, 5, busy)]), 'feels').label, 'Bustling');
  // Order of the rows must not matter: every phone names the same word.
  const visits = [...calmFirst, ...many(11, 50, 5, busy)];
  assert.deepEqual(answer([...visits].reverse()), answer(visits));
});

test('praise and complaints both leave the answer after six months', () => {
  const recent = many(10, 0, 10, pastry);
  const result = answer([...recent, ...many(20, 100, 200, espresso, calm, seats)]);
  assert.equal(result.people, 10);
  assert.equal(fact(result, 'care'), undefined);
  assert.equal(fact(result, 'feels'), undefined);
  assert.equal(need(result, 'seats').verdict, 'unknown');
  assert.equal(buildPlaceReviewSummary(buildPlaceEvidence(many(3, 0, 200, espresso), 'cafe', now), 'cafe').answer, undefined);
});

test('answers say yes, careful or unknown with the count of people behind them', () => {
  const result = answer([...many(9, 0, 10, espresso, calm), ...many(6, 100, 5, seats, wifi)]);
  assert.equal(need(result, 'coffee').verdict, 'yes');
  assert.equal(need(result, 'coffee').yes.count, 9);
  assert.equal(need(result, 'seats').verdict, 'careful');
  assert.equal(need(result, 'wifi').verdict, 'careful');
  assert.equal(need(result, 'outside').verdict, 'unknown');
  // Weak WiFi is not weak coffee.
  assert.equal(need(result, 'coffee').concern, undefined);
});

test('a serious concern leads the heads up even when fewer people report it', () => {
  const result = answer([...many(12, 0, 10, seats), ...many(1, 100, 5, poisoning)]);
  assert.equal(fact(result, 'care').label, 'Food Safety Concern');
});

test('the sentence needs at least one in five people behind each part', () => {
  assert.equal(answer([...many(50, 0, 10, espresso, calm), ...many(9, 100, 5, work)]).sentence, 'A quiet coffee shop.');
  assert.equal(answer([...many(30, 0, 10, espresso, calm), ...many(10, 100, 5, work)]).sentence, 'A quiet coffee shop for working.');
});

test('a contractor keeps a style word beside the work', () => {
  const result = answer(many(12, 0, 10, S('good', 'service_quality_work', 'Quality Work'), S('vibe', 'service_style_detail_oriented', 'Detail-oriented')), { category: 'home_services', subcategory: 'Contractor' });
  assert.equal(result.sentence, 'A careful contractor.');
  assert.equal(fact(result, 'known').label, 'Quality Work');
});

test('a store type is never described as a feeling', () => {
  assert.equal(fact(answer(many(12, 0, 10, espresso, wineBar)), 'feels'), undefined);
});

test('any kind of place gets a natural name, or no sentence at all', () => {
  assert.equal(placeNoun({ category: 'restaurant', subcategory: 'italian' }), 'Italian restaurant');
  assert.equal(placeNoun({ category: 'attraction', subcategory: 'theme_park_ride' }), 'ride');
  assert.equal(placeNoun({ category: 'home_services', subcategory: 'Contractor' }), 'contractor');
  assert.equal(placeNoun({ category: 'other', subcategory: '' }), undefined);
  assert.equal(buildPlaceAnswer([{ key: 'vibe', title: '', topics: [{ label: 'Quiet', count: 30, tone: 'neutral' }] }], 40, 'other').sentence, undefined);
});

test('places inside a Universe ask about what they are', () => {
  const ids = subject => buildPlaceAnswer([], 20, subject).needs.map(item => item.id);
  assert(ids('restroom').includes('stocked'));
  assert(ids('airport lounge').includes('wifi'));
  assert(ids('hotel pool').includes('crowds'));
  assert(ids('ride').includes('thrill'));
  assert(ids('Dentist').includes('gentle'));
});

test('mobile uses exactly the same rules', { skip: !fs.existsSync(path.join(__dirname, '../../tavvy-mobile')) }, () => {
  for (const name of ['placeAnswer', 'placeEvidence', 'placeReviewSummary']) assert.equal(fs.readFileSync(path.join(__dirname, `../../tavvy-mobile/lib/${name}.ts`), 'utf8'), fs.readFileSync(path.join(__dirname, `../lib/${name}.ts`), 'utf8'));
});
