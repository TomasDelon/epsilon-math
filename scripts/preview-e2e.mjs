import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temporary = await mkdtemp(join(tmpdir(), 'epsilon-preview-e2e-'));
const container = join(temporary, 'owner-profile');
const stableDirectory = join(container, 'data');
const results = join(root, 'test-results');
await mkdir(stableDirectory, { recursive: true });
await mkdir(results, { recursive: true });
const stableConfig = JSON.stringify({ version: 1, directory: stableDirectory });
await writeFile(join(container, 'config.json'), stableConfig);
await writeFile(join(stableDirectory, 'progress.sqlite'), 'untouched-stable-progress');
const errors = [], requests = [], checks = [];
let application, page;
const executablePath = process.env.EPSILON_TEST_EXECUTABLE;
const kind = executablePath ? 'packaged' : 'development';

async function launch() {
  application = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [...(executablePath ? [] : [root]), ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
    env: { ...process.env, EPSILON_PROFILE_DIR: container }, timeout: 45000,
  });
  const runtime = await application.evaluate(({ app }) => ({ profile: app.getPath('userData'), session: app.getPath('sessionData'), name: app.getName(), packaged: app.isPackaged, version: app.getVersion() }));
  assert.equal(runtime.profile, join(container, 'preview'));
  assert.equal(runtime.session, runtime.profile);
  assert.equal(runtime.name, 'epsilon-math-preview');
  if (executablePath) {
    assert.equal(runtime.packaged, true);
    assert.equal(runtime.version, process.env.EPSILON_TEST_VERSION);
  }
  page = await application.firstWindow();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({ session }) => session.defaultSession.enableNetworkEmulation({ offline: true }));
}
async function snapshot() { return page.evaluate(() => window.epsilon.bootstrap()); }
async function ready(id) {
  await page.locator(`[data-figure-id="${id}"]`).waitFor();
  await page.waitForFunction(() => document.querySelector('#figure-answer')?.tagName === 'MATH-FIELD');
  await page.waitForFunction(() => [...document.querySelectorAll('.math-figure img')].every(img => img.complete && img.naturalWidth > 0));
  await page.waitForFunction(() => document.fonts.status === 'loaded');
}
async function setAnswer(value) {
  await page.locator('#figure-answer').evaluate((field, value) => { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); }, value);
}
async function theme(value) {
  await page.evaluate(value => { document.documentElement.dataset.theme = value; }, value);
}

try {
  await launch();
  await page.getByRole('heading', { name: 'Your preview space' }).waitFor();
  const fresh = await snapshot();
  assert.equal(fresh.channel, 'preview');
  assert.equal(fresh.configured, false);
  assert.deepEqual(fresh.photos, {});
  assert.equal(fresh.suggestedDirectory, join(container, 'preview/data'));
  const wrongFolder = await page.evaluate(async path => {
    try { await window.epsilon.setup(path); return false; } catch { return true; }
  }, stableDirectory);
  assert.equal(wrongFolder, true);
  await application.evaluate(({ dialog }) => { dialog.showOpenDialog = async () => { throw new Error('Preview opened a folder picker'); }; });
  assert.equal(await page.evaluate(() => window.epsilon.chooseDataDirectory()), fresh.suggestedDirectory);
  await page.locator('[data-action="setup-directory"]').click();
  await ready('parabola');
  await page.waitForFunction(async () => (await window.epsilon.bootstrap()).state !== null);
  const initial = (await snapshot()).state;
  checks.push('Separate profile, Chromium session and fixed SQLite directory; stable folder redirection refused.');

  const updateResponses = await page.evaluate(async () => {
    await window.epsilon.confirmUpdateBoot();
    return Promise.all([window.epsilon.checkForUpdates(), window.epsilon.downloadUpdate(), window.epsilon.installUpdate()]);
  });
  assert.ok(updateResponses.every(value => value.status === 'idle' && /Preview/.test(value.message)));
  checks.push('Every manual updater operation and Mac confirmation are inert in the preview.');

  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  assert.match(await page.locator('#figure-input-feedback').textContent(), /Enter an answer/);
  assert.equal(await page.locator('#figure-feedback').isVisible(), false);
  await page.locator('#figure-keyboard').click();
  await page.waitForFunction(() => window.mathVirtualKeyboard?.visible);
  assert.equal(await page.locator('#figure-keyboard').getAttribute('aria-expanded'), 'true');
  await page.locator('.MLK__keycap[data-keycap-value="2"]').first().click();
  await page.waitForFunction(() => document.querySelector('#figure-answer').getValue('latex') === '2');
  await page.evaluate(() => window.mathVirtualKeyboard.hide());
  await setAnswer('');
  for (const mode of ['light', 'dark']) {
    await theme(mode);
    for (const width of [1180, 800, 640, 360]) {
      await page.setViewportSize({ width, height: 840 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${mode} layout fits ${width}`);
      assert.equal(await page.locator('.figure-' + mode).isVisible(), true);
    }
    await page.screenshot({ path: join(results, `preview-parabola-${mode}-narrow.png`), fullPage: true });
    await page.setViewportSize({ width: 1180, height: 840 });
    await page.screenshot({ path: join(results, `preview-parabola-${mode}.png`), fullPage: true });
  }
  await theme('light');
  await setAnswer('2');
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.correct').waitFor();
  await page.waitForFunction(() => document.querySelector('.figure-light').getAttribute('src').includes('correction'));
  assert.deepEqual((await snapshot()).state, initial);
  await page.screenshot({ path: join(results, 'preview-parabola-correct.png'), fullPage: true });
  checks.push('Question and correction SVGs render offline in both themes at four widths; checks are unscored.');

  await page.locator('[data-figure="next"]').click();
  await ready('sequence');
  await page.waitForFunction(() => document.activeElement?.id === 'figure-answer');
  await page.keyboard.type('3/16');
  assert.equal(await page.evaluate(async () => {
    const { FIGURE_EXERCISES, checkFigureAnswer } = await import('./figure-preview.js');
    return checkFigureAnswer(document.querySelector('#figure-answer').getValue('latex'), FIGURE_EXERCISES[1]).correct;
  }), true, 'Typing immediately after Next enters the correct fraction in MathLive');
  await setAnswer(String.raw`\frac{3}{16}`);
  const draft = await page.locator('#figure-answer').evaluate(field => field.getValue('latex'));
  await page.locator('[data-nav="settings"]').click();
  assert.equal(await page.locator('[data-action="check-updates"]').count(), 0);
  await page.locator('[data-nav="train"]').click();
  await ready('sequence');
  assert.equal(await page.locator('#figure-answer').evaluate(field => field.getValue('latex')), draft);
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.correct').waitFor();
  await page.screenshot({ path: join(results, 'preview-sequence-correct.png'), fullPage: true });
  checks.push('MathLive retains typing focus and navigation drafts; a real LaTeX fraction round trip checks correctly.');

  await page.locator('[data-figure="next"]').click();
  await ready('tangent');
  await page.waitForFunction(() => document.activeElement?.id === 'figure-answer');
  await setAnswer('2(x-1)+1');
  await page.keyboard.press('Enter');
  await page.locator('#figure-feedback.correct').waitFor();
  assert.deepEqual((await snapshot()).state, initial);
  assert.equal(await page.locator('.katex-error').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await page.screenshot({ path: join(results, 'preview-tangent-correct.png'), fullPage: true });
  checks.push('Point-slope tangent input is accepted; no study progress, XP or browser storage changes.');

  await application.close(); application = undefined;
  await launch();
  await ready('parabola');
  assert.deepEqual((await snapshot()).state, initial);
  await setAnswer('-1');
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.wrong').waitFor();
  await page.screenshot({ path: join(results, 'preview-parabola-wrong.png'), fullPage: true });
  await page.locator('[data-figure="next"]').click();
  await ready('sequence');
  await page.locator('#figure-keyboard').click();
  await page.waitForFunction(() => window.mathVirtualKeyboard?.visible);
  await page.locator('[data-figure="reveal"]').click();
  await page.waitForFunction(() => !window.mathVirtualKeyboard.visible);
  await page.locator('#figure-feedback.assisted').waitFor();
  assert.deepEqual((await snapshot()).state, initial);
  await page.locator('[data-figure="exit"]').click();
  await page.locator('[data-action="category"][data-cat="negative"]').click();
  await page.waitForFunction(() => document.querySelector('#answer')?.tagName === 'MATH-FIELD');
  checks.push('Restart preserves SQLite state; wrong and revealed answers stay unscored; existing algebra practice remains accessible.');
  assert.equal(await readFile(join(container, 'config.json'), 'utf8'), stableConfig);
  assert.equal(await readFile(join(stableDirectory, 'progress.sqlite'), 'utf8'), 'untouched-stable-progress');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = { ok: true, platform: process.platform, kind, checks, rendererErrors: errors, remotePracticeRequests: requests };
  await writeFile(join(results, `preview-e2e-${kind}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  await page?.screenshot({ path: join(results, 'preview-failure.png'), fullPage: true }).catch(() => {});
  await writeFile(join(results, `preview-e2e-${kind}.json`), JSON.stringify({ ok: false, message: error.message, errors, requests, checks }, null, 2));
  throw error;
} finally {
  await application?.close().catch(() => {});
  await rm(temporary, { recursive: true, force: true });
}
