import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temporary = await mkdtemp(join(tmpdir(), 'epsilon-e2e-'));
const profile = join(temporary, 'profile');
const dataDirectory = join(temporary, 'chosen-data');
const resultDirectory = join(root, 'test-results');
await mkdir(dataDirectory, { recursive: true });
await mkdir(resultDirectory, { recursive: true });
let application;
let page;
const errors = [];
const requests = [];
const checks = [];
// Await the IPC result before deciding whether native state is ready. An async
// waitForFunction predicate is itself truthy before its Promise has resolved.
async function waitForNative(predicate,argument){
  const deadline=Date.now()+15000;
  do{
    const result=await page.evaluate(predicate,argument);
    if(result)return result;
    await new Promise(resolve=>setTimeout(resolve,40));
  }while(Date.now()<deadline);
  throw Error('Timed out waiting for committed native state: '+predicate.toString());
}
async function launch() {
  const executablePath = process.env.EPSILON_TEST_EXECUTABLE;
  application = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [...(executablePath ? [] : [root]), ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
    env: { ...process.env, EPSILON_PROFILE_DIR: profile, EPSILON_DISABLE_UPDATE_CHECK: '1' },
    timeout: 45000,
  });
  if (executablePath) {
    const native = await application.evaluate(({ app }) => ({ packaged: app.isPackaged, version: app.getVersion() }));
    assert.equal(native.packaged, true);
    assert.equal(native.version, process.env.EPSILON_TEST_VERSION);
  }
  page = await application.firstWindow();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({ session }) => session.defaultSession.enableNetworkEmulation({ offline: true }));
}
async function click(action) { await page.locator(`[data-action="${action}"]`).first().click(); }
async function navigate(name) { await page.locator(`[data-nav="${name}"]`).click(); }
async function snapshot() { return page.evaluate(() => window.epsilon.bootstrap()); }
async function waitSaved() {
  await page.waitForFunction(() => !document.querySelector('#save-status') || document.querySelector('#save-status').hidden);
}

try {
  await launch();
  await page.getByRole('heading', { name: 'Your progress folder' }).waitFor();
  assert.equal((await snapshot()).configured, false);
  await application.evaluate(({ dialog }, folder) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] }); }, dataDirectory);
  await click('choose-directory');
  await page.getByText(dataDirectory, { exact: true }).waitFor();
  await click('setup-directory');
  await page.waitForFunction(() => !document.body.classList.contains('desktop-setup'));
  assert.equal((await snapshot()).directory, dataDirectory);
  checks.push('First-run folder selection uses native IPC and SQLite.');

  await navigate('train');
  await page.locator('[data-action="category"][data-cat="negative"]').click();
  await page.waitForFunction(() => document.querySelector('#answer')?.tagName === 'MATH-FIELD');
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const roundTrips = await page.evaluate(async () => {
    const { BANK } = await import('./content.js');
    const { toLatex, checkAnswer } = await import('./math.js');
    const field = document.querySelector('#answer');
    const failures = [];
    for (const q of BANK) {
      field.value = q.answer === 'undefined' ? '\\text{undefined}' : toLatex(q.answer);
      const actual = field.getValue('latex');
      const result = checkAnswer(actual, q);
      if (!result.correct || result.form === false) failures.push({ id: q.id, actual, result });
    }
    field.value = '';
    return { count: BANK.length, failures };
  });
  assert.equal(roundTrips.count, 107);
  assert.deepEqual(roundTrips.failures, []);
  checks.push('All 107 authored answers pass after an actual MathLive LaTeX round trip.');
  assert.equal(await page.locator('.katex-error').count(), 0);
  await click('keyboard');
  await page.waitForFunction(() => window.mathVirtualKeyboard?.visible);
  assert.equal(await page.locator('#keyboard-toggle').getAttribute('aria-expanded'), 'true');
  await page.evaluate(() => window.mathVirtualKeyboard.hide());
  for (const width of [1180, 360]) {
    await page.setViewportSize({ width, height: 840 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `No horizontal page overflow at ${width}px`);
  }
  await page.setViewportSize({ width: 1180, height: 840 });
  checks.push('MathLive keyboard opens; layout fits 1180px and 360px.');

  await page.evaluate(async () => {
    const { BANK } = await import('./content.js');
    const { toLatex } = await import('./math.js');
    const given = [...document.querySelectorAll('#given annotation')].map(node => node.textContent);
    const prompt = document.querySelector('#prompt annotation').textContent;
    const q = BANK.find(item => toLatex(item.prompt + '=') === prompt && JSON.stringify(item.given.map(toLatex)) === JSON.stringify(given));
    if (!q) throw new Error('Could not identify the displayed exercise');
    const field = document.querySelector('#answer');
    field.value = toLatex(q.answer);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('#feedback').hidden);
  await waitSaved();
  const answer = await snapshot();
  assert.equal(answer.state.wins, 1);
  assert.equal(answer.state.attempts, 1);
  assert.equal(answer.state.answerStreak, 1);
  await page.screenshot({ path: join(resultDirectory, 'desktop-answer.png') });
  checks.push('A checked answer earns one victory only after a committed SQLite save.');

  await navigate('settings');
  await page.getByRole('heading', { name: 'Your learning space' }).waitFor();
  await page.locator('#review-explanation summary').click();
  assert.equal(await page.locator('#review-explanation').getAttribute('open'), '');
  assert.equal(await page.locator('.settings-review-timeline > div').count(), 6);
  await page.screenshot({ path: join(resultDirectory, 'settings-review.png'), fullPage: true });
  await page.locator('#pref-dailyGoal-10').check();
  await waitForNative(async () => (await window.epsilon.bootstrap()).state.settings.dailyGoal === 10);
  await page.locator('#pref-size-6').check();
  await waitForNative(async () => (await window.epsilon.bootstrap()).state.settings.size === 6);
  await page.locator('#pref-theme-dark').check();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.locator('#review-explanation').getAttribute('open'), '');
  await page.locator('#review-explanation summary').click();
  await page.screenshot({ path: join(resultDirectory, 'settings-dark.png'), fullPage: true });
  await page.locator('#pref-theme-light').check();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await page.locator('#sound-effects').uncheck();
  await waitForNative(async () => (await window.epsilon.bootstrap()).state.settings.sound === false);
  assert.equal(await page.locator('.settings-switch-state').textContent(), 'Off');
  await page.screenshot({ path: join(resultDirectory, 'settings-light.png'), fullPage: true });
  for (const width of [1180, 800, 640, 360]) {
    await page.setViewportSize({ width, height: 840 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `Settings fits ${width}px`);
  }
  await page.screenshot({ path: join(resultDirectory, 'settings-narrow.png'), fullPage: true });
  await page.setViewportSize({ width: 1180, height: 840 });
  await click('recommended-settings');
  await waitForNative(async () => {
    const saved = (await window.epsilon.bootstrap()).state;
    return saved.settings.dailyGoal === 5 && saved.settings.size === 12 && saved.settings.sound && saved.settings.theme === 'system' && saved.wins === 1;
  });
  assert.equal(await page.locator('#pref-dailyGoal-5').isChecked(), true);
  assert.equal(await page.locator('#pref-size-12').isChecked(), true);
  assert.equal(await page.locator('#pref-theme-system').isChecked(), true);
  await page.locator('#sound-effects').uncheck();
  await waitForNative(async () => (await window.epsilon.bootstrap()).state.settings.sound === false);
  await page.locator('#settings-data summary').click();
  assert.equal(await page.locator('#settings-data').getAttribute('open'), '');
  assert.equal(await page.locator('.settings-data-path code').textContent(), dataDirectory);
  await page.setViewportSize({ width: 360, height: 840 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Expanded data panel fits narrow layout');
  await page.setViewportSize({ width: 1180, height: 840 });
  checks.push('Redesigned Settings: native controls persist, explanations stay open, light and dark render, four widths fit, and recommended defaults preserve progress.');
  await click('backup');
  const exportPath = join(temporary, 'progress.json');
  await application.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, exportPath);
  await click('export');
  await page.getByText('Progress exported.', { exact: true }).waitFor();
  assert.equal(JSON.parse(await readFile(exportPath, 'utf8')).wins, 1);
  checks.push('Sound preference, native export and recovery backup work.');

  const before = (await snapshot()).state;
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await application.close();
  application = undefined;
  await launch();
  await page.waitForFunction(() => !document.body.classList.contains('desktop-setup'));
  assert.deepEqual((await snapshot()).state, before);
  checks.push('Restart preserves the complete state without browser storage.');
  await navigate('settings');
  if (!process.env.EPSILON_TEST_EXECUTABLE) {
    await click('check-updates');
    if (process.platform === 'darwin') await page.getByText('Updates are available from the installed Mac application.').waitFor();
    else await page.getByText('Updates are available from the installed Linux AppImage.').waitFor();
    checks.push('Development builds explain update availability without downloading.');
  }
  await navigate('overview');
  await page.screenshot({ path: join(resultDirectory, 'desktop-home.png') });
  assert.deepEqual(errors, [], 'No renderer exceptions');
  assert.deepEqual(requests, [], 'Practice uses no remote resources');
  const report = { ok: true, platform: process.platform, checks, mathLiveRoundTrips: roundTrips.count, rendererErrors: errors, remotePracticeRequests: requests };
  await writeFile(join(resultDirectory, 'e2e.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  if (page && !page.isClosed()) await page.screenshot({ path: join(resultDirectory, 'e2e-failure.png') }).catch(() => {});
  console.error(error);
  console.error('Renderer errors:', errors);
  process.exitCode = 1;
} finally {
  if (application) await application.close().catch(() => {});
  await rm(temporary, { recursive: true, force: true });
}
