// Builds a review candidate without editing package.json or the stable release feed.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const target = process.argv[2] ?? (process.platform === 'darwin' ? 'mac' : 'linux');
if (!['linux', 'mac'].includes(target) || process.argv.length > 3) {
  throw new Error('Usage: node scripts/package-preview.mjs [linux|mac]');
}
if ((target === 'mac' && process.platform !== 'darwin') || (target === 'linux' && process.platform !== 'linux')) {
  throw new Error('Build each desktop preview on its own operating system.');
}
if (target === 'mac' && process.arch !== 'arm64') throw new Error('The Mac preview requires an Apple Silicon runner.');

const version = process.env.EPSILON_PREVIEW_VERSION ?? '0.2.0-preview.13';
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-preview\.[1-9]\d*$/.test(version)) {
  throw new Error('EPSILON_PREVIEW_VERSION must be a version such as 0.2.0-preview.3.');
}
const manifestBefore = await readFile(join(root, 'package.json'), 'utf8');
const manifest = JSON.parse(manifestBefore);
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const sourceDirty = Boolean(execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], { cwd: root, encoding: 'utf8' }).trim());
const environment = { ...process.env, EPSILON_BUILD_CHANNEL: 'preview', CSC_IDENTITY_AUTO_DISCOVERY: 'false' };
execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: environment, stdio: 'inherit' });
const buildInfo = JSON.parse(await readFile(join(root, 'dist/build-info.json'), 'utf8'));
if (buildInfo.channel !== 'preview') throw new Error('Refusing to package a runtime that is not compiled for preview.');

const output = join(root, 'release-preview');
await mkdir(output, { recursive: true });
const temporary = await mkdtemp(join(tmpdir(), 'epsilon-preview-package-'));
const config = {
  ...manifest.build,
  extends: null,
  appId: 'com.tomasdelon.epsilonmath.preview',
  productName: 'ε-math Preview',
  // AppImage expands ${arch} to x86_64; keep a single explicit artifact contract.
  artifactName: target === 'mac'
    ? 'epsilon-math-preview-${version}-mac-arm64.${ext}'
    : 'epsilon-math-preview-${version}-linux-x64.${ext}',
  directories: { ...manifest.build.directories, output },
  publish: null,
  extraMetadata: {
    name: 'epsilon-math-preview',
    productName: 'ε-math Preview',
    desktopName: 'epsilon-math-preview.desktop',
    version,
    epsilonChannel: 'preview',
    epsilonSourceCommit: sourceCommit,
    epsilonSourceDirty: sourceDirty,
  },
  linux: {
    ...manifest.build.linux,
    executableName: 'epsilon-math-preview',
    publish: null,
    desktop: {
      entry: {
        Name: 'ε-math Preview',
        Comment: 'Review upcoming ε-math designs in a separate profile',
        StartupWMClass: 'epsilon-math-preview',
      },
    },
  },
  mac: { ...manifest.build.mac, identity: '-', notarize: false, publish: null },
};

try {
  const configPath = join(temporary, 'preview.json');
  await writeFile(configPath, JSON.stringify(config, null, 2));
  execFileSync(process.execPath, [
    join(root, 'node_modules/electron-builder/cli.js'),
    '--projectDir', root, '--config', configPath,
    ...(target === 'mac' ? ['--mac', 'dmg', 'zip', '--arm64'] : ['--linux', 'AppImage', '--x64']),
    '--publish', 'never',
  ], { cwd: root, env: environment, stdio: 'inherit' });

  const platform = target === 'mac' ? 'darwin' : 'linux';
  const arch = target === 'mac' ? 'arm64' : 'x64';
  const extensions = target === 'mac' ? ['dmg', 'zip'] : ['AppImage'];
  const artifacts = [];
  for (const extension of extensions) {
    const name = `epsilon-math-preview-${version}-${target === 'mac' ? 'mac' : 'linux'}-${arch}.${extension}`;
    const file = join(output, name);
    const digest = createHash('sha256');
    for await (const chunk of createReadStream(file)) digest.update(chunk);
    artifacts.push({ name, bytes: (await stat(file)).size, sha256: digest.digest('hex') });
  }
  const record = {
    format: 1, channel: 'preview', version, sourceCommit, sourceDirty, platform, arch,
    appId: config.appId, artifacts,
  };
  await writeFile(join(output, `preview-record-${platform}-${arch}.json`), JSON.stringify(record, null, 2) + '\n');
  console.log(JSON.stringify(record, null, 2));
} finally {
  await rm(temporary, { recursive: true, force: true });
  if (await readFile(join(root, 'package.json'), 'utf8') !== manifestBefore) {
    throw new Error('package.json changed during preview packaging. Inspect the worktree before proceeding.');
  }
}
