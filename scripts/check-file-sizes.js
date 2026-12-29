'use strict';
// Usage: node scripts/check-file-sizes.js <limit in MB>
// Fails when any file git would publish has reached the limit. GitHub refuses
// a push that contains a file over 100 MB, so the workflows check just below
// that before pushing, and at 80 MB afterwards as an early warning.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const MB = 1024 * 1024; // GitHub's limit is counted in these too
const limit = Number(process.argv[2]);
if (!(limit > 0)) { console.error('Usage: node scripts/check-file-sizes.js <limit in MB>'); process.exit(2); }

const root = path.join(__dirname, '..');
const names = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { cwd: root, encoding: 'utf8', maxBuffer: 256 * MB }).split('\0').filter(Boolean);
const files = [...new Set(names)]
  .map(name => ({ name, size: fs.statSync(path.join(root, name), { throwIfNoEntry: false })?.size ?? 0 }))
  .sort((a, b) => b.size - a.size);

const show = file => `${file.name} is ${(file.size / MB).toFixed(1)} MB`;
if (files.length) console.log(`Largest file: ${show(files[0])} (checked against ${limit} MB)`);
for (const file of files.filter(f => f.size >= limit * MB)) {
  console.log(`::error title=File too large for GitHub::${show(file)}. GitHub refuses files over 100 MB, which stops the site updating. Split it, as scripts/movie-store.js does.`);
  process.exitCode = 1;
}
