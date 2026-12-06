import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createScene } from '../authoring/figures/scenes.mjs';
import { models, serializableModels } from '../authoring/figures/models.mjs';
import { readingModels, serializableReadingModels, createReadingScene } from '../authoring/figures/reading.mjs';
import {setModels,createSetScene} from '../authoring/figures/sets.mjs';
const reading = process.argv.includes('--reading');
const sets=process.argv.includes('--sets');
if(sets&&reading)throw Error('Choose a single figure family.');

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = JSON.parse(await readFile(join(root, 'authoring/figures/engine-source.json'), 'utf8'));
const engineDirectory = process.env.EPSILON_FIGURE_ENGINE_DIR;
if (!engineDirectory) throw new Error('Set EPSILON_FIGURE_ENGINE_DIR to the reviewed external Mathematical Illustration Studio. Normal app builds use committed SVGs.');
const engine = resolve(engineDirectory);
const sha256 = value => createHash('sha256').update(value).digest('hex');
for (const [file, expected] of Object.entries(source.sha256)) {
  if (sha256(await readFile(join(engine, file))) !== expected) throw new Error(`Unreviewed illustration-engine source: ${file}`);
}
const requireFromEngine = createRequire(join(engine, 'package.json'));
const mathjaxPackage = requireFromEngine.resolve('mathjax-full/package.json');
if (JSON.parse(await readFile(mathjaxPackage, 'utf8')).version !== source.mathjaxVersion) throw new Error('Unexpected MathJax version.');

const scratch = await mkdtemp(join(tmpdir(), 'epsilon-figure-authoring-'));
try {
  const bridge = join(scratch, 'engine.cjs');
  await build({
    stdin: {
      contents: `export * from './src/core.ts'; export * from './src/geometry.ts'; export {renderMath} from './src/mathjax.ts';`,
      resolveDir: engine,
      sourcefile: 'epsilon-authoring-bridge.ts',
      loader: 'ts',
    },
    bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: bridge,
  });
  const api = createRequire(import.meta.url)(bridge);
  const outputs = [];
  for (const id of Object.keys(sets?setModels:reading ? readingModels : models)) {
    for (const state of (sets?['correction']:['question', 'correction'])) {
      for (const theme of ['light', 'dark']) {
        const scene = (sets?createSetScene:reading ? createReadingScene : createScene)(api, id, state, theme);
        const svg = api.renderDiagram(scene, api.renderMath, { idPrefix: `epsilon-${id}-${state}-${theme}`, labelPlacementPrecision: 3 }) + '\n';
        // This is a fixed, reviewed authoring path. Imported SVG is never accepted.
        if (/<(?:script|foreignObject|image|iframe)\b|\son\w+=|(?:href|src)=["'](?!#)|url\(["']?(?!#)/i.test(svg)) {
          throw new Error(`Unsafe or externally referenced SVG output: ${id}/${state}/${theme}`);
        }
        const filename = `${id}-${state}-${theme}.svg`;
        outputs.push({ id, state, theme, filename, sha256: sha256(svg), bytes: Buffer.byteLength(svg), width: 420, height: sets?112:240, alt: scene.description });
        const directory = join(root, 'src/renderer/assets/figures');
        await mkdir(directory, { recursive: true });
        await writeFile(join(directory, filename), svg);
      }
    }
  }
  const manifest = { schemaVersion: 1, engine: source, mathjax: { name: 'mathjax-full', version: '3.2.2', license: 'Apache-2.0' }, models: sets?setModels:reading ? serializableReadingModels() : serializableModels(), figures: outputs };
  await writeFile(join(root, sets?'src/renderer/assets/figures/set-manifest.json':reading ? 'src/renderer/assets/figures/reading-manifest.json' : 'src/renderer/assets/figures/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Generated ${outputs.length} deterministic, offline SVG assets with the reviewed external engine.`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
