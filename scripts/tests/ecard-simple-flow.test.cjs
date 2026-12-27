/** Pasted links, tap-to-edit and sharing. Pure helpers only: no network, no writes. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript');
function load(name) {
  const module = { exports: {} }, code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../../lib/ecard', name + '.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, URL, encodeURIComponent, encodeURI }); return module.exports;
}
const plain = value => JSON.parse(JSON.stringify(value));
const { readPastedLink } = load('pastedLink'), { partForText, readEditMessage, editPartFor } = load('editTarget'), { cardAddress, shareTargets } = load('shareLinks'), { presentCardLink, industryLabel, cardSocials, socialHref } = load('cardLinks');
test('a pasted link fills in its own type, title and address', () => {
  assert.deepEqual(plain(readPastedLink('instagram.com/jordan')), { platform: 'instagram', title: 'Instagram', url: 'https://instagram.com/jordan' });
  assert.deepEqual(plain(readPastedLink('https://calendly.com/jordan/30')), { platform: 'website', title: 'Book a time', url: 'https://calendly.com/jordan/30' });
  assert.equal(readPastedLink('hello@example.com').url, 'mailto:hello@example.com'); assert.equal(readPastedLink('+1 (555) 010-0100').url, 'tel:+15550100100');
  assert.equal(readPastedLink('www.riverastudio.com').title, 'riverastudio.com');
  assert.equal(readPastedLink('notinstagram.com/x').platform, 'website');
});
test('unsafe or unreadable text is never turned into a link', () => {
  for (const value of ['', '   ', 'hello there', 'javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'https://user:pass@example.com', 'x'.repeat(3000)]) assert.equal(readPastedLink(value), null, value.slice(0, 30));
});
test('tapping the card opens the part that was touched', () => {
  const card = { full_name: 'Jordan Rivera', title: 'Designer', phone: '+1 555 0100', city: 'Boston', bio: 'Thoughtful work for local businesses.', ballot_number: '2696' };
  assert.equal(partForText('+1 555 0100', card), 'contact'); assert.equal(partForText('Jordan  Rivera', card), 'profile'); assert.equal(partForText('VOTE 2696', card), 'civic');
  assert.equal(partForText('Save contact', card), null);
  const node = (over = {}) => ({ closest: () => null, textContent: '', parentElement: null, ...over });
  assert.equal(editPartFor(node({ closest: selector => selector === '[data-edit]' ? { getAttribute: () => 'social' } : null }), {}, card), 'social');
  assert.equal(editPartFor(node({ closest: selector => selector === '.link-btn' ? {} : null }), {}, card), 'links');
  assert.equal(editPartFor(node(), {}, card), 'design');
});
test('only known edit messages are accepted', () => {
  assert.equal(readEditMessage({ type: 'tavvy-ecard-edit', part: 'links' }), 'links');
  for (const value of [null, 'links', { type: 'other', part: 'links' }, { type: 'tavvy-ecard-edit', part: 'delete' }]) assert.equal(readEditMessage(value), null);
});
test('sharing uses only the public address', () => {
  assert.equal(cardAddress({ slug: 'jordan-rivera', id: 'x' }), 'https://tavvy.com/jordan-rivera');
  const targets = shareTargets('https://tavvy.com/a', 'Here is my card:');
  assert.equal(targets.whatsapp, 'https://wa.me/?text=Here%20is%20my%20card%3A%20https%3A%2F%2Ftavvy.com%2Fa'); assert(targets.sms.startsWith('sms:?&body=')); assert(targets.email.startsWith('mailto:?subject='));
});
test('one symbol per link, readable industries and each network once', () => {
  assert.deepEqual(plain(presentCardLink('📅 Book a call')), { title: 'Book a call', emoji: '📅', icon: 'calendar' });
  assert.equal(presentCardLink('Our work').emoji, undefined); assert.equal(industryLabel('tech_it'), 'Technology & IT'); assert.equal(industryLabel('Custom Cabinets'), 'Custom Cabinets');
  assert.deepEqual(plain(cardSocials([{ platform: 'instagram', url: '@a' }], { instagram: 'b', facebook: 'c' })).map(item => item.platform), ['instagram', 'facebook']);
  assert.equal(socialHref('instagram', '@jordan'), 'https://instagram.com/jordan');
});
