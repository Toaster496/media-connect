#!/usr/bin/env node
/**
 * Build script for MediaConnect.
 * - Bundles content script entry points via esbuild (IIFE)
 * - Copies all assets to dist/
 * - Copies manifest.json to dist/
 */

import esbuild from 'esbuild';
import {
  copyFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  rmSync,
} from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');

// ── Clean dist/ ──
if (existsSync(DIST)) {
  rmSync(DIST, { recursive: true, force: true });
}
mkdirSync(DIST, { recursive: true });
console.log('✓ cleaned dist/');

// ── Ensure subdirs exist ──
for (const sub of ['content', 'popup', 'options', 'lib', 'icons', 'background']) {
  mkdirSync(join(DIST, sub), { recursive: true });
}

// ── Build content scripts (IIFE bundles) ──
const contentEntries = [
  { entry: 'content/entry-soundcloud.js', out: 'content/soundcloud.bundle.js' },
  { entry: 'content/entry-youtube.js', out: 'content/youtube.bundle.js' },
];

for (const { entry, out } of contentEntries) {
  const result = await esbuild.build({
    entryPoints: [join(SRC, entry)],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome114'],
    outfile: join(DIST, out),
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
  });
  if (result.errors.length > 0) {
    console.error(`✗ Build failed for ${entry}:`);
    for (const err of result.errors) console.error(err);
    process.exit(1);
  }
  console.log(`✓ bundled ${entry} → ${out}`);
}

// ── Copy page-world.js (runs in main world, not bundled) ──
copyFileSync(join(SRC, 'content/page-world.js'), join(DIST, 'content/page-world.js'));
console.log('✓ copied content/page-world.js');

// ── Copy popup/ files ──
for (const file of ['popup.html', 'popup.js', 'popup.css']) {
  copyFileSync(join(SRC, 'popup', file), join(DIST, 'popup', file));
}
console.log('✓ copied popup/ files');

// ── Copy options/ files ──
for (const file of ['options.html', 'options.js', 'options.css', 'welcome.html', 'welcome.js', 'privacy.html']) {
  copyFileSync(join(SRC, 'options', file), join(DIST, 'options', file));
}
console.log('✓ copied options/ files');

// ── Copy lib/ files ──
const libDir = join(SRC, 'lib');
if (existsSync(libDir)) {
  for (const file of readdirSync(libDir)) {
    if (file.endsWith('.js')) {
      copyFileSync(join(libDir, file), join(DIST, 'lib', file));
    }
  }
  console.log('✓ copied lib/ files');
}

// ── Copy background/ ──
copyFileSync(join(SRC, 'background/background.js'), join(DIST, 'background/background.js'));
console.log('✓ copied background.js');

// ── Copy icons/ ──
const iconDir = join(ROOT, 'icons');
if (existsSync(iconDir)) {
  for (const file of readdirSync(iconDir)) {
    copyFileSync(join(iconDir, file), join(DIST, 'icons', file));
  }
  console.log('✓ copied icons/');
}

// ── Copy PRIVACY.md ──
const privacySrc = join(ROOT, 'PRIVACY.md');
if (existsSync(privacySrc)) {
  copyFileSync(privacySrc, join(DIST, 'PRIVACY.md'));
  console.log('✓ copied PRIVACY.md');
}

// ── Copy manifest.json ──
const manifestPath = join(ROOT, 'manifest.json');
if (existsSync(manifestPath)) {
  copyFileSync(manifestPath, join(DIST, 'manifest.json'));
  console.log('✓ copied manifest.json');
} else {
  console.warn('⚠ manifest.json not found in root — you need to create it');
}

console.log('\n🎉 Build complete → dist/');
