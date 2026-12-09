import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temporary = await mkdtemp(join(tmpdir(), 'epsilon-preview-e2e-'));
const container = join(temporary, 'owner-profile');
const stableDirectory = join(container, 'data');
const production=process.env.EPSILON_TEST_CHANNEL==='stable';
const testProfile=production?join(temporary,'production-profile'):container;
const results = join(root, 'test-results');
await mkdir(stableDirectory, { recursive: true });
await mkdir(results, { recursive: true });
const stableConfig = JSON.stringify({ version: 1, directory: stableDirectory });
await writeFile(join(container, 'config.json'), stableConfig);
await writeFile(join(stableDirectory, 'progress.sqlite'), 'untouched-stable-progress');
const errors = [], requests = [], figureRequests = [], checks = [];
let application, page;
const executablePath = process.env.EPSILON_TEST_EXECUTABLE;
const kind = executablePath ? 'packaged' : 'development';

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
  figureRequests.length = 0;
  application = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [...(executablePath ? [] : [root]), ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
    env: { ...process.env, EPSILON_PROFILE_DIR: testProfile, EPSILON_DISABLE_UPDATE_CHECK:'1' }, timeout: 45000,
  });
  const runtime = await application.evaluate(({ app }) => ({ profile: app.getPath('userData'), session: app.getPath('sessionData'), name: app.getName(), packaged: app.isPackaged, version: app.getVersion() }));
  assert.equal(await realpath(runtime.profile),await realpath(production?testProfile:join(container,'preview')));
  if(!production)assert.equal(runtime.session,runtime.profile);
  assert.equal(runtime.name,production?'epsilon-math':'epsilon-math-preview');
  if (executablePath) {
    assert.equal(runtime.packaged, true);
    assert.equal(runtime.version, process.env.EPSILON_TEST_VERSION);
  }
  page = await application.firstWindow();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
    if (request.url().includes('/assets/figures/')) figureRequests.push(request.url());
  });
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({ session }) => session.defaultSession.enableNetworkEmulation({ offline: true }));
}
async function snapshot() { return page.evaluate(() => window.epsilon.bootstrap()); }
async function selectSciencesPo(){const b=page.locator('[data-course="sciences-po"]');if(await b.getAttribute('aria-pressed')!=='true')await b.click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();}
async function openSkill(id) { await page.locator('[data-nav="overview"]').click(); await selectSciencesPo(); await chooseSkill(page,'[data-action="category"][data-cat="'+id+'"]'); }
async function ready(id) {
  await page.locator(`[data-figure-id="${id}"]`).waitFor();
  await page.waitForFunction(() => document.querySelector('#figure-answer')?.tagName === 'MATH-FIELD');
  await page.waitForFunction(() => document.fonts.status === 'loaded');
}
async function questionHasNoGraph(id) {
  assert.equal(await page.locator('.math-figure, .figure-light, .figure-dark').count(), 0, `${id}: no graph or accessible graph description before checking`);
  assert.equal(await page.locator('#figure-feedback').isVisible(), false);
  assert.equal(figureRequests.some(url => url.includes(`/assets/figures/${id}-`)), false, `${id}: no figure asset is requested before checking`);
}
async function correctionReady(id) {
  assert.equal(await page.locator('#figure-feedback .figure-solution + #correction-figure').count(), 1, 'The calculation precedes the graph');
  assert.equal(await page.locator('#correction-figure img').count(), 2);
  await page.waitForFunction(() => [...document.querySelectorAll('#correction-figure img')].every(img => img.complete && img.naturalWidth > 0));
  for (const mode of ['light', 'dark']) {
    assert.ok((await page.locator('.figure-' + mode).getAttribute('src')).endsWith(`${id}-correction-${mode}.svg`));
  }
  await solutionFits();
  const placement=await page.locator('.figure-correction-grid').evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,width:innerWidth,calc:el.querySelector('.figure-solution').getBoundingClientRect().right,graph:el.querySelector('figure').getBoundingClientRect().left}));
  if(placement.width>=740){assert.equal(placement.columns,2);assert.ok(placement.calc<=placement.graph+1);}
}
async function solutionFits() {
  const layout = await page.locator('.figure-solution').evaluate(block => {
    const style = getComputedStyle(block);
    const bounds = block.getBoundingClientRect();
    const steps = [...block.querySelectorAll('.figure-solution-step math')].map(math => {
      const rect = math.getBoundingClientRect();
      const step = math.closest('.figure-solution-step');
      const stepRect = step.getBoundingClientRect();
      const content = [...math.querySelectorAll('mfrac, semantics > mrow')].map(node => {
        const inner = node.getBoundingClientRect();
        return { top: inner.top, bottom: inner.bottom, left: inner.left, right: inner.right };
      });
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
        stepTop: stepRect.top, stepBottom: stepRect.bottom, content };
    });
    return { x: style.overflowX, y: style.overflowY, width: block.clientWidth, height: block.clientHeight,
      scrollWidth: block.scrollWidth, scrollHeight: block.scrollHeight,
      top: bounds.top, bottom: bounds.bottom, left: bounds.left, right: bounds.right, steps };
  });
  assert.equal(layout.x, 'visible', 'Calculation must not create an inner horizontal scroll container');
  assert.equal(layout.y, 'visible', 'Calculation must not create an inner vertical scroll container');
  assert.ok(layout.scrollWidth <= layout.width + 1, 'All calculation steps fit the card width');
  assert.ok(layout.scrollHeight <= layout.height + 1, 'Calculation height grows to fit all steps');
  assert.ok(layout.steps.length > 0);
  for (const [index, step] of layout.steps.entries()) {
    assert.ok(step.top >= layout.top - 1 && step.bottom <= layout.bottom + 1, 'Math stays inside its naturally sized calculation block');
    assert.ok(step.left >= layout.left - 1 && step.right <= layout.right + 1, 'Math stays inside the card width');
    for (const content of step.content) {
      assert.ok(content.top >= step.stepTop - 1 && content.bottom <= step.stepBottom + 1, 'Fractions and mathematical content fit their step height');
      assert.ok(content.left >= layout.left - 1 && content.right <= layout.right + 1, 'Mathematical content fits, not just its outer block');
    }
    if (index) assert.ok(step.top - layout.steps[index - 1].bottom >= 15, 'Separate calculation steps have at least 15px of clear space');
  }
}
async function setAnswer(value) {
  await page.locator('#figure-answer').evaluate((field, value) => { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); }, value);
}
async function theme(value) {
  await page.evaluate(value => { document.documentElement.dataset.theme = value; }, value);
}

try {
  await launch();
  await page.getByRole('heading', { name: production?'Your progress folder':'Your preview space' }).waitFor();
  const fresh = await snapshot();
  assert.equal(fresh.channel,production?'stable':'preview');
  assert.equal(fresh.learningFeatures,true);
  assert.equal(fresh.configured, false);
  assert.deepEqual(fresh.photos, {});
  assert.equal(fresh.suggestedDirectory,production?join(testProfile,'data'):join(container,'preview/data'));
  const wrongFolder = await page.evaluate(async path => {
    try { await window.epsilon.setup(path); return false; } catch { return true; }
  }, stableDirectory);
  assert.equal(wrongFolder, true);
  if(!production){
  await application.evaluate(({ dialog }) => { dialog.showOpenDialog = async () => { throw new Error('Preview opened a folder picker'); }; });
  assert.equal(await page.evaluate(() => window.epsilon.chooseDataDirectory()), fresh.suggestedDirectory);
  }
  await page.locator('[data-action="setup-directory"]').click();
  await page.locator('.dashboard-grid').waitFor();
  await waitForNative(async () => (await window.epsilon.bootstrap()).state !== null);
  assert.equal(await page.locator('.category-grid .category-card').count(),12);
  await selectSciencesPo();
  assert.equal(await page.locator('.topic-choice[data-action="topic-open"]').count(),6);
  assert.equal(await page.locator('.figure-preview-link, [data-action="adaptive-lesson"], [data-action="figure-preview"]').count(),0);
  await openSkill('test-sequences');await ready('sequence');await questionHasNoGraph('sequence');
  await openSkill('test-tangents');await ready('tangent');await questionHasNoGraph('tangent');
  await openSkill('test-quadratics');await ready('parabola');
  await questionHasNoGraph('parabola');
  await waitForNative(async () => (await window.epsilon.bootstrap()).state !== null);
  const initial = (await snapshot()).state;
  checks.push(production?'Production channel and isolated test profile confirmed; archived figures accessible.':'Separate profile, Chromium session and fixed SQLite directory; stable folder redirection refused.');

  if(!production){
  const updateResponses = await page.evaluate(async () => {
    await window.epsilon.confirmUpdateBoot();
    return Promise.all([window.epsilon.checkForUpdates(), window.epsilon.downloadUpdate(), window.epsilon.installUpdate()]);
  });
  assert.ok(updateResponses.every(value => value.status === 'idle' && /Preview/.test(value.message)));
  checks.push('Every manual updater operation and Mac confirmation are inert in the preview.');

  }

  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  assert.match(await page.locator('#figure-input-feedback').textContent(), /Enter both coordinates/);
  assert.equal(await page.locator('#figure-feedback').isVisible(), false);
  await setAnswer(String.raw`\frac{2}{}`);
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await questionHasNoGraph('parabola');
  await setAnswer('');
  await page.locator('#figure-keyboard').click();
  // The keyboard becomes visible before its asynchronous geometry notification.
  await page.waitForFunction(() => window.mathVirtualKeyboard?.visible && document.querySelector('#figure-keyboard')?.getAttribute('aria-expanded') === 'true');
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
      await questionHasNoGraph('parabola');
    }
    await page.screenshot({ path: join(results, `preview-parabola-${mode}-narrow.png`), fullPage: true });
    await page.setViewportSize({ width: 1180, height: 840 });
    await page.screenshot({ path: join(results, `preview-parabola-${mode}.png`), fullPage: true });
  }
  await theme('light');
  await setAnswer('2');
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await questionHasNoGraph('parabola');
  await page.locator('#figure-beta').evaluate(field=>{field.value='-1';field.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.correct').waitFor();
  await correctionReady('parabola');
  for (const mode of ['light', 'dark']) {
    await theme(mode);
    for (const width of [1180, 800, 640, 360]) {
      await page.setViewportSize({ width, height: 840 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${mode} correction fits ${width}`);
      assert.equal(await page.locator('.figure-' + mode).isVisible(), true);
      await solutionFits();
    }
    await page.screenshot({ path: join(results, `preview-parabola-correction-${mode}-narrow.png`), fullPage: true });
  }
  await theme('light');
  await page.setViewportSize({ width: 1180, height: 840 });
  assert.deepEqual((await snapshot()).state, initial);
  await page.screenshot({ path: join(results, 'preview-parabola-correct.png'), fullPage: true });
  checks.push('Calculation questions have no graph, labels or figure requests before a valid check; empty and unfinished input reveal nothing.');
  checks.push('Correction graphs follow the worked calculation and render offline in both themes at four widths; checks are unscored.');
  checks.push('Calculation steps have separate block layout, clear vertical gaps and natural height without an inner scrollbar.');

  await page.locator('[data-figure="next"]').click();
  await ready('sequence');
  await questionHasNoGraph('sequence');
  await page.waitForFunction(() => document.activeElement?.id === 'figure-answer');
  await page.keyboard.type('3/16');
  assert.equal(await page.evaluate(async () => {
    const { FIGURE_EXERCISES, checkFigureAnswer } = await import('./figure-preview.js');
    return checkFigureAnswer(document.querySelector('#figure-answer').getValue('latex'), FIGURE_EXERCISES[1]).correct;
  }), true, 'Typing immediately after Next enters the correct fraction in MathLive');
  await setAnswer(String.raw`\frac{3}{16}`);
  const draft = await page.locator('#figure-answer').evaluate(field => field.getValue('latex'));
  await page.locator('[data-nav="settings"]').click();
  assert.equal(await page.locator('[data-action="check-updates"]').count(), production?1:0);
  await page.locator('[data-nav="train"]').click();
  await ready('sequence');
  await questionHasNoGraph('sequence');
  assert.equal(await page.locator('#figure-answer').evaluate(field => field.getValue('latex')), draft);
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.correct').waitFor();
  await correctionReady('sequence');
  for (const mode of ['light', 'dark']) {
    await theme(mode);
    for (const width of [1180, 800, 640, 360]) {
      await page.setViewportSize({ width, height: 840 });
      await solutionFits();
    }
  }
  await theme('light');
  await page.setViewportSize({ width: 1180, height: 840 });
  await page.screenshot({ path: join(results, 'preview-sequence-correct.png'), fullPage: true });
  checks.push('MathLive retains typing focus and navigation drafts; a real LaTeX fraction round trip checks correctly.');

  await page.locator('[data-figure="next"]').click();
  await ready('tangent');
  await questionHasNoGraph('tangent');
  await page.waitForFunction(() => document.activeElement?.id === 'figure-answer');
  await setAnswer('2(x-1)+1');
  await page.keyboard.press('Enter');
  await page.locator('#figure-feedback.correct').waitFor();
  await correctionReady('tangent');
  for (const mode of ['light', 'dark']) {
    await theme(mode);
    for (const width of [1180, 800, 640, 360]) {
      await page.setViewportSize({ width, height: 840 });
      await solutionFits();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${mode} tangent correction fits ${width}`);
    }
  }
  await theme('light');
  await page.setViewportSize({ width: 1180, height: 840 });
  assert.deepEqual((await snapshot()).state, initial);
  assert.equal(await page.locator('.katex-error').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await page.screenshot({ path: join(results, 'preview-tangent-correct.png'), fullPage: true });
  checks.push('Point-slope tangent input is accepted; no study progress, XP or browser storage changes.');

  await application.close(); application = undefined;
  await launch();
  await page.locator('.dashboard-grid').waitFor();
  await openSkill('test-quadratics');await ready('parabola');
  await questionHasNoGraph('parabola');
  assert.deepEqual((await snapshot()).state, initial);
  await setAnswer('2');
  await page.locator('#figure-beta').evaluate(field=>{field.value='1';field.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.getByRole('button', { name: 'Check answer', exact: true }).click();
  await page.locator('#figure-feedback.wrong').waitFor();
  await correctionReady('parabola');
  await page.screenshot({ path: join(results, 'preview-parabola-wrong.png'), fullPage: true });
  await page.locator('[data-figure="next"]').click();
  await ready('sequence');
  await questionHasNoGraph('sequence');
  await page.locator('#figure-keyboard').click();
  await page.waitForFunction(() => window.mathVirtualKeyboard?.visible);
  await page.locator('[data-figure="reveal"]').click();
  await page.waitForFunction(() => !window.mathVirtualKeyboard.visible);
  await page.locator('#figure-feedback.assisted').waitFor();
  await correctionReady('sequence');
  assert.deepEqual((await snapshot()).state, initial);
  await page.locator('[data-figure="exit"]').click();
  assert.equal(await page.locator('.category-grid [data-cat^="test-"]').count(),0);
  assert.equal(await page.locator('.figure-preview-link').count(),0);
  await page.locator('[data-course="algebra"]').click();
  await page.locator('[data-course="algebra"][aria-pressed="true"]').waitFor();
  await chooseSkill(page,'[data-action="category"][data-cat="negative"]');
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
