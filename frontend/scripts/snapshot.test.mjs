import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = fileURLToPath(new URL('.', import.meta.url));
const snapshotPath = path.resolve(scriptsDir, '..', 'src', 'generated', 'snapshot.json');

test('build-snapshot generates verified FSSAI counts and INS profiles', () => {
  execFileSync(process.execPath, ['build-snapshot.mjs'], { cwd: scriptsDir, stdio: 'pipe' });
  const snap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  assert.equal(snap.top_categories.length, 16);
  assert.ok(snap.featured_additives.some((a) => a.ins === '211'));
  assert.ok(snap.sample_category_lookup.direct_provisions.length > 0);
});
