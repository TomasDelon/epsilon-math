import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { chmod, copyFile, mkdir, mkdtemp, readFile, readdir, readlink, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const [previewArgument, releaseArgument, expectedVersion = '0.1.0'] = process.argv.slice(2);
if (!previewArgument || !releaseArgument) {
  throw new Error('Usage: node scripts/update-e2e.mjs preview.AppImage release.AppImage [expected-version]');
}
if (process.platform !== 'linux' || process.getuid?.() === 0) {
  throw new Error('Run this AppImage replacement test as a normal Linux desktop user.');
}

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const resultDirectory = join(root, 'test-results');
const temporary = await mkdtemp(join(tmpdir(), 'epsilon-update-e2e-'));
const profile = join(temporary, 'profile');
const installedFile = join(temporary, 'epsilon-math.AppImage');
const expectedFile = resolve(releaseArgument);
await mkdir(resultDirectory, { recursive: true });
await copyFile(resolve(previewArgument), installedFile);
await chmod(installedFile, 0o755);

const environment = {
  ...process.env,
  EPSILON_PROFILE_DIR: profile,
  EPSILON_DISABLE_UPDATE_CHECK: '1',
  APPIMAGE_EXTRACT_AND_RUN: '1',
};
delete environment.ELECTRON_RUN_AS_NODE;
delete environment.APPIMAGE;

let application;
let page;
let successful = false;
let processLog = '';
const report = { ok: false, expectedVersion, checks: [], rendererErrors: [] };
const knownFixtureProcesses = new Map();

async function hashFile(file) {
  const hash = createHash('sha512');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function matchingProcesses() {
  const directories = (await readdir('/proc', { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name));
  const inspected = await Promise.all(directories.map(async entry => {
    try {
      const directory = join('/proc', entry.name);
      const stat = await readFile(join(directory, 'stat'), 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      const pid = Number(entry.name);
      const identity = fields[19]; // Kernel start time prevents matching a reused PID.
      const values = (await readFile(join(directory, 'environ'), 'utf8')).split('\0');
      return { pid, identity, parentPid: Number(fields[1]),
        selected: values.includes(`EPSILON_PROFILE_DIR=${profile}`) || knownFixtureProcesses.get(pid) === identity };
    } catch {
      // Processes can exit while /proc is being inspected.
      return null;
    }
  }));
  const processes = inspected.filter(Boolean);
  // Chromium can erase its /proc environment. Its marker-bearing AppImage parent
  // still establishes ownership; retain verified descendants if they are reparented.
  for (let changed = true; changed;) {
    changed = false;
    const parents = new Set(processes.filter(process => process.selected).map(process => process.pid));
    for (const process of processes) {
      if (!process.selected && parents.has(process.parentPid)) {
        process.selected = true;
        changed = true;
      }
    }
  }
  const found = await Promise.all(processes.filter(process => process.selected).map(async process => {
    knownFixtureProcesses.set(process.pid, process.identity);
    try {
      const directory = join('/proc', String(process.pid));
      const executable = await readlink(join(directory, 'exe'));
      const command = (await readFile(join(directory, 'cmdline'), 'utf8')).split('\0').filter(Boolean);
      return { ...process, executable, command };
    } catch { return null; }
  }));
  return found.filter(Boolean);
}

async function stopFixtureProcesses() {
  const selected = await matchingProcesses();
  for (const process of selected) {
    try { globalThis.process.kill(process.pid, 'SIGTERM'); } catch { /* Already exited. */ }
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    if (!(await matchingProcesses()).length) return;
    await sleep(250);
  }
  // Each remaining identity belongs to this run's uniquely marked process family.
  for (const process of await matchingProcesses()) {
    try { globalThis.process.kill(process.pid, 'SIGKILL'); } catch { /* Already exited. */ }
  }
}

async function waitForRespawn(previousPids) {
  const deadline = Date.now() + 360000;
  while (Date.now() < deadline) {
    const processes = await matchingProcesses();
    const main = processes.find(process => !previousPids.has(process.pid)
      && /^(?:epsilon-math|ε-math|electron)$/.test(basename(process.executable))
      && !process.command.some(argument => argument.startsWith('--type=')));
    if (main) {
      // A detached main process must survive startup before it counts as a restart.
      await sleep(1500);
      if ((await matchingProcesses()).some(process => process.pid === main.pid)) return main;
    }
    await sleep(250);
  }
  throw new Error('The updater did not restart a surviving application process with the isolated test profile.');
}

async function launch() {
  application = await electron.launch({
    executablePath: installedFile,
    env: environment,
    timeout: 90000,
  });
  application.process().stdout?.on('data', chunk => { processLog = (processLog + chunk).slice(-60000); });
  application.process().stderr?.on('data', chunk => { processLog = (processLog + chunk).slice(-60000); });
  page = await application.firstWindow();
  page.setDefaultTimeout(45000);
  page.on('pageerror', error => report.rendererErrors.push(error.message));
  await page.waitForLoadState('domcontentloaded');
}

async function snapshot() {
  return page.evaluate(() => window.epsilon.bootstrap());
}

async function waitForSnapshot(predicate, description) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    const saved = await snapshot();
    if (predicate(saved)) return saved;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

async function click(action) {
  await page.locator(`[data-action="${action}"]`).first().click();
}

async function waitWritable() {
  await page.waitForFunction(() => {
    const main = document.querySelector('#main');
    return main && !main.inert && main.getAttribute('aria-busy') === 'false';
  });
}

async function waitForUpdateStatus(status, timeout = 300000) {
  const state = await page.evaluate(async ({ status, timeout }) => {
    return new Promise((resolve, reject) => {
      let unsubscribe;
      const timer = setTimeout(() => { unsubscribe?.(); reject(new Error(`Timed out waiting for update ${status}.`)); }, timeout);
      unsubscribe = window.epsilon.onUpdate(state => {
        if (state.status !== status && state.status !== 'error') return;
        clearTimeout(timer);
        unsubscribe?.();
        if (state.status === 'error') reject(new Error(state.message || 'Update failed.'));
        else resolve(state);
      });
    });
  }, { status, timeout });
  assert.equal(state.version, expectedVersion);
  return state;
}

try {
  console.log('Launching the previous AppImage in an isolated profile.');
  await launch();
  const first = await snapshot();
  report.fromVersion = first.version;
  assert.notEqual(first.version, expectedVersion, 'The fixture must start at an older version.');
  assert.equal(first.configured, false);
  assert.equal(first.suggestedDirectory, join(profile, 'data'));
  await click('setup-directory');
  await waitForSnapshot(saved => saved.state !== null, 'the first saved state');
  await waitWritable();
  await click('recommended');
  await page.waitForFunction(() => document.querySelector('#answer')?.tagName === 'MATH-FIELD');
  assert.equal(await page.locator('#given .math-typeset').first().getAttribute('aria-label'), 'b=1-x');
  assert.equal(await page.locator('#prompt .math-typeset').first().getAttribute('aria-label'), '-b=');
  report.initialEditorFocus = await page.locator('#answer').evaluate(field => ({
    documentFocused: document.hasFocus(), active: document.activeElement?.tagName,
    innerActive: field.shadowRoot?.activeElement?.tagName, readOnly: field.readOnly,
    inert: document.querySelector('#main').inert,
  }));
  console.log('Initial editor focus:', JSON.stringify(report.initialEditorFocus));
  // Xvfb has no desktop window manager to focus the newly shown BrowserWindow.
  await application.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    window.focus();
    window.webContents.focus();
  });
  await page.locator('#answer').click();
  await page.locator('#answer').evaluate(field => field.focus());
  await page.waitForFunction(() => document.hasFocus() && document.activeElement === document.querySelector('#answer'));
  await page.keyboard.type('x-1');
  report.enteredAnswer = await page.locator('#answer').evaluate(field => field.getValue('latex'));
  console.log('MathLive answer:', report.enteredAnswer);
  await page.locator('#submit').click();
  await page.waitForFunction(() => !document.querySelector('#feedback').hidden || !document.querySelector('#form-feedback').hidden);
  if (await page.locator('#form-feedback').isVisible()) {
    throw new Error(`MathLive validation: ${await page.locator('#form-feedback').textContent()}`);
  }
  await waitForSnapshot(saved => saved.state?.wins === 1, 'one committed victory');
  await waitWritable();
  await page.locator('[data-nav="settings"]').click();
  await page.locator('#sound-effects').uncheck();
  await waitForSnapshot(saved => saved.state?.settings.sound === false, 'the sound preference');
  await waitWritable();
  if (await page.locator('#daily-goal').count()) await page.locator('#daily-goal').selectOption('10');
  else await page.locator('#pref-dailyGoal-10').check();
  await waitForSnapshot(saved => saved.state?.settings.dailyGoal === 10, 'the daily goal');
  await waitWritable();
  const before = await snapshot();
  assert.equal(before.state.wins, 1);
  assert.ok(before.state.xp > 0);
  assert.equal(before.directory, join(profile, 'data'));
  report.checks.push('A real answer and preferences were saved through the normal interface.');
  const backupDirectory = join(before.directory, 'backups');
  const previousBackups = new Set(await readdir(backupDirectory));
  await page.screenshot({ path: join(resultDirectory, 'update-before.png') });

  console.log('Checking and downloading the published update.');
  await click('check-updates');
  await waitForUpdateStatus('available');
  assert.equal((await snapshot()).version, first.version);
  const statuses = [];
  let rejectUpdate;
  await page.exposeFunction('recordUpdateState', state => {
    if (statuses.at(-1) !== state.status) {
      statuses.push(state.status);
      console.log('Update status:', state.status);
    }
    if (state.status === 'error') rejectUpdate?.(new Error(state.message || 'Update failed.'));
  });
  await page.evaluate(() => {
    window.epsilon.onUpdate(state => { void window.recordUpdateState(state).catch(() => {}); });
  });
  const previousProcesses = await matchingProcesses();
  const previousPids = new Set(previousProcesses.map(process => process.pid));
  const previousMain = previousProcesses.filter(process => /^(?:epsilon-math|ε-math|electron)$/.test(basename(process.executable))
    && !process.command.some(argument => argument.startsWith('--type=')));
  assert.ok(previousMain.length, 'The fixture main process must be traceable to its isolated profile.');
  // AppImage restart can retain the debug transport. Observe OS process replacement
  // rather than requiring Playwright's application-close notification to arrive.
  void page.waitForEvent('close', { timeout: 360000 }).then(() => { report.oldWindowClosed = true; }).catch(() => {});
  const updateFailed = new Promise((_resolve, reject) => { rejectUpdate = reject; });
  const installation = Promise.race([waitForRespawn(previousPids), updateFailed]);
  const updateClick = page.locator('[data-action="download-update"]').click().catch(error => {
    if (!/closed|Target page/i.test(error.message)) throw error;
  });
  const [restarted] = await Promise.all([installation, updateClick]);
  assert.ok(!(await matchingProcesses()).some(process => previousMain.some(previous => previous.pid === process.pid && previous.identity === process.identity)),
    'The previous Electron main process must exit during installation.');
  application = undefined;
  assert.ok(statuses.includes('downloading'), 'The single update action must report download progress.');
  assert.ok(statuses.includes('ready'), 'The updater must verify the download before installation.');
  assert.ok(statuses.includes('installing'), 'The same update action must begin installation.');
  report.updateStatuses = statuses;
  report.checks.push('One Update now click downloaded the public release and began installation.');

  report.restartedPid = restarted.pid;
  report.checks.push('The installer replaced the executable and automatically started the new application.');
  await stopFixtureProcesses();
  const [installedHash, expectedHash] = await Promise.all([hashFile(installedFile), hashFile(expectedFile)]);
  assert.equal(installedHash, expectedHash, 'The installed AppImage must be byte-identical to the released artifact.');
  report.installedSha512 = installedHash;
  report.checks.push('The stable executable path contains the exact released AppImage.');

  const newBackups = (await readdir(backupDirectory)).filter(file => !previousBackups.has(file) && file.startsWith('manual-'));
  assert.equal(newBackups.length, 1, 'Installation creates one recovery backup.');
  const backup = new DatabaseSync(join(backupDirectory, newBackups[0]), { readOnly: true });
  try {
    const row = backup.prepare('SELECT revision, snapshot FROM progress WHERE id = 1').get();
    assert.equal(row.revision, before.revision);
    assert.deepEqual(JSON.parse(row.snapshot), before.state);
    assert.equal(backup.prepare('PRAGMA quick_check').get().quick_check, 'ok');
  } finally {
    backup.close();
  }
  report.checks.push('A valid pre-installation SQLite backup contains the exact saved revision.');

  console.log('Reopening the installed update and verifying the saved data.');
  await launch();
  await page.waitForFunction(() => !document.body.classList.contains('desktop-setup'));
  const after = await snapshot();
  assert.equal(after.version, expectedVersion);
  assert.equal(after.directory, before.directory);
  assert.equal(after.revision, before.revision);
  assert.deepEqual(after.state, before.state);
  await page.locator('[data-nav="settings"]').click();
  assert.equal(await page.locator('#sound-effects').isChecked(), false);
  if (await page.locator('#daily-goal').count()) assert.equal(await page.locator('#daily-goal').inputValue(), '10');
  else assert.equal(await page.locator('#pref-dailyGoal-10').isChecked(), true);
  await page.screenshot({ path: join(resultDirectory, 'update-after.png') });
  report.checks.push('The new version reopens the same database with identical progress and preferences.');
  assert.deepEqual(report.rendererErrors, []);
  report.ok = true;
  successful = true;
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  report.error = error.stack || String(error);
  report.fixture = temporary;
  if (page && !page.isClosed()) await page.screenshot({ path: join(resultDirectory, 'update-failure.png') }).catch(() => {});
  console.error(error);
  console.error(`The failed fixture is retained at ${temporary}`);
  process.exitCode = 1;
} finally {
  if (application) await Promise.race([application.close().catch(() => {}), sleep(10000)]);
  await stopFixtureProcesses();
  await writeFile(join(resultDirectory, 'update-e2e.json'), JSON.stringify(report, null, 2));
  await writeFile(join(resultDirectory, 'update-e2e.log'), processLog);
  if (successful) await rm(temporary, { recursive: true, force: true });
}
