// Every fixed phrase handed to copy('…') must have a translation; otherwise it silently stays in English.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.resolve(__dirname, '../..'), ex = {};
new Function('exports', ts.transpileModule(fs.readFileSync(path.join(root, 'lib/releaseCopy.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(ex);
const any = new Set(Object.keys(ex.RELEASE_COPY_KEYS).map(key => key.toLowerCase())), known = text => text in ex.RELEASE_COPY_KEYS || (/^[A-Z]/.test(text) && any.has(text.toLowerCase())) || !!ex.EXISTING_COPY_KEYS[text.toLowerCase()];
const walk = dir => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
test('every phrase passed to copy() can be translated', () => {
  const missing = new Set();
  for (const file of ['components', 'pages', 'screens', 'lib', 'hooks'].flatMap(dir => walk(path.join(root, dir)))) for (const [, raw] of fs.readFileSync(file, 'utf8').matchAll(/\bcopy\('((?:[^'\\]|\\.)*)'/g)) { const text = raw.replace(/\\'/g, "'"); if (!known(text)) missing.add(`${path.relative(root, file)}: ${text}`); }
  assert.deepEqual([...missing], []);
});
