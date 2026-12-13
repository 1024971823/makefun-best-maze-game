import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { buildDossier, sourceImports } from '../vendor/makefun-game.ts';

const sourceOnly = process.argv.includes('--source');
const root = resolve(sourceOnly ? '.' : process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || 'out');
const gameRoot = join(root, 'game');
const files = [];
const directories = [];

async function listTree(directory) {
  directories.push(directory);
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    assert(Buffer.byteLength(path.slice(root.length + 1)) <= 1000, `Path exceeds 1,000 bytes: ${path}`);
    assert(!entry.isSymbolicLink(), `${path} must not be a symbolic link`);
    if (entry.isDirectory()) await listTree(path);
    else if (entry.isFile()) files.push(path);
    else assert.fail(`${path} must be a plain file`);
  }
}

await listTree(gameRoot);
assert(files.includes(join(gameRoot, 'index.html')), 'game/index.html is included');
const totalBytes = (await Promise.all(files.map(async path => (await stat(path)).size))).reduce((sum, size) => sum + size, 0);
assert(files.length + directories.length <= 993, 'game tree respects its entry limit');
assert(totalBytes <= 48 * 1024 * 1024, 'game tree respects its byte limit');
assert((await stat(join(gameRoot, 'index.html'))).size <= 1024 * 1024, 'index.html is within its limit');

const index = await readFile(join(gameRoot, 'index.html'), 'utf8');
const references = [];
for (const [, attributes] of index.matchAll(/<(?:script|link|img|source|video|audio|iframe)\b([^>]*)>/gi)) {
  const referencesInTag = [...attributes.matchAll(/\b(?:src|href)\s*=\s*(["'])(.*?)\1/gi)];
  for (const [, , reference] of referencesInTag) {
    if (reference.startsWith('#') || reference.startsWith('data:')) continue;
    assert(!/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference), `external reference is forbidden: ${reference}`);
    const from = join(gameRoot, 'index.html');
    const relativeTarget = reference.startsWith('/') ? join(gameRoot, reference.slice(1)) : resolve(gameRoot, reference);
    assert(relativeTarget === gameRoot || relativeTarget.startsWith(gameRoot + sep), `reference leaves game/: ${reference}`);
    assert((await stat(relativeTarget)).isFile(), `referenced local file is missing: ${reference}`);
    references.push({ reference, from });
  }
}

for (const file of files.filter(path => ['.js', '.mjs'].includes(extname(path)))) {
  const source = await readFile(file, 'utf8');
  const dynamic = [...source.matchAll(/\bimport\s*\(\s*(["'])(.*?)\1\s*\)/g)].map(match => match[2]);
  for (const specifier of [...sourceImports(source), ...dynamic]) {
    if (specifier.startsWith('data:')) continue;
    assert(!/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(specifier), `external module is forbidden: ${file} -> ${specifier}`);
    assert(/^(?:\.\.?\/|\/)/.test(specifier), `no import map for ${specifier}`);
    const target = specifier.startsWith('/') ? resolve(gameRoot, specifier.slice(1)) : resolve(file, '..', specifier);
    assert(target === gameRoot || target.startsWith(gameRoot + sep), `module escapes game/: ${file} -> ${specifier}`);
    assert((await stat(target)).isFile(), `module file is missing: ${file} -> ${specifier}`);
    references.push({ reference: specifier, from: file });
  }
}

for (const file of files.filter(path => extname(path) === '.css')) {
  const source = await readFile(file, 'utf8');
  for (const [, reference] of source.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    if (reference.startsWith('data:')) continue;
    assert(!/^(?:[a-z][a-z\d+.-]*:|\/\/|\/)/i.test(reference), `external CSS asset is forbidden: ${reference}`);
    const target = resolve(file, '..', reference);
    assert(target.startsWith(gameRoot + sep) && (await stat(target)).isFile(), `CSS asset is missing: ${reference}`);
    references.push({ reference, from: file });
  }
}

assert(references.some(item => item.reference === './src/game.js'));
assert(references.some(item => item.reference === './style.css'));
console.log(`game_files and references passed. ${files.length} files, ${directories.length - 1} subdirectories, ${totalBytes} bytes, ${references.length} local references.`);
if (sourceOnly) process.exit(0);
const screenshotsRoot = join(root, 'screenshots');
const screenshots = await readdir(screenshotsRoot, { withFileTypes: true });
assert(screenshots.every(entry => entry.isFile()), 'screenshots directory contains only regular files');
assert(screenshots.length >= 3 && screenshots.length <= 4, 'expected three or four real screenshots');
const dossierPath = join(root, 'dossier.json');
const currentDossier = await readFile(dossierPath);
const expectedDossier = Buffer.from(buildDossier(root, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
assert(currentDossier.equals(expectedDossier), 'dossier.json must exactly match vendor buildDossier output');

console.log(`Artifact check passed: ${files.length} game files, ${directories.length} folders, ${totalBytes} bytes; ${references.length} local references resolve; dossier bytes match.`);
