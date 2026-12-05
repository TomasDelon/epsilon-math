import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
await rm(join(root, 'dist'), { recursive: true, force: true });
await mkdir(join(root, 'dist'), { recursive: true });
await build({
  absWorkingDir: root,
  entryPoints: { main: 'src/main/main.ts', preload: 'src/preload/preload.ts' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outdir: 'dist',
  outExtension: { '.js': '.cjs' },
  external: ['electron', 'electron-updater'],
  sourcemap: false,
});
await cp(join(root, 'src/renderer'), join(root, 'dist/renderer'), { recursive: true });
if (process.platform === 'darwin') {
  await mkdir(join(root, 'dist', 'native'), { recursive: true });
  execFileSync('/usr/bin/clang', ['-std=c11', '-D_DARWIN_C_SOURCE', '-Wall', '-Wextra', '-Werror', '-O2', '-arch', process.arch, '-mmacosx-version-min=13.0', 'src/native/mac-install-helper.c', '-o', 'dist/native/mac-install-helper'], { cwd: root, stdio: 'inherit' });
}
console.log('Built desktop runtime and offline renderer.');
