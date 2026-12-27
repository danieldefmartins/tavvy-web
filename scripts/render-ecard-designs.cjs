/**
 * Photographs every eCard design and colour with the real card renderer, so the pictures people
 * choose from are always exactly what they get. Run after any change to how cards look:
 *   npm run build && npx next start -p 3177   (in another window)
 *   node scripts/render-ecard-designs.cjs http://localhost:3177
 */
const fs = require('fs'), path = require('path'), ts = require('typescript'), puppeteer = require('puppeteer'), sharp = require('sharp');
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText, file);
const root = path.join(__dirname, '..'), base = process.argv[2] || 'http://localhost:3177', only = process.argv[3], out = path.join(root, 'public/images/ecard-designs');
const { TEMPLATES } = require(path.join(root, 'config/eCardTemplates.ts')), { templatePreviewData } = require(path.join(root, 'lib/ecard/templateExamples.ts'));
const { localExampleAssets } = require(path.join(root, 'lib/ecard/templateSelection.ts')), { createECardPreviewMessage } = require(path.join(root, 'lib/ecard/previewBridge.ts'));
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined }), page = await browser.newPage();
  await page.setBypassServiceWorker(true); await page.setViewport({ width: 360, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setRequestInterception(true); page.on('request', request => /^(GET|HEAD)$/.test(request.method()) ? request.continue() : request.abort());
  await page.goto(`${base}/app/ecard/studio-preview`, { waitUntil: 'networkidle2' });
  let count = 0, bytes = 0;
  for (const template of TEMPLATES) for (const scheme of template.colorSchemes) {
    if (only && template.id !== only) continue;
    const data = localExampleAssets(templatePreviewData(template, scheme.id), base);
    await page.evaluate(message => window.postMessage(message, window.location.origin), createECardPreviewMessage(data.card, data.links));
    await new Promise(done => setTimeout(done, 450));
    await page.evaluate(async () => { document.querySelector('main').scrollTop = 0; await document.fonts.ready; document.getAnimations().forEach(motion => { try { motion.finish(); } catch { /* endless motion stays */ } }); await Promise.all([...document.images].map(image => image.complete ? 0 : new Promise(done => { image.onload = image.onerror = done; }))); });
    await new Promise(done => setTimeout(done, 250));
    const file = path.join(out, `${template.id}--${scheme.id}.webp`);
    await sharp(await page.screenshot({ type: 'png' })).webp({ quality: 82 }).toFile(file); count++; bytes += fs.statSync(file).size;
  }
  await browser.close(); console.log(`${count} designs, ${Math.round(bytes / 1024)} KB`);
})().catch(error => { console.error(error); process.exit(1); });
