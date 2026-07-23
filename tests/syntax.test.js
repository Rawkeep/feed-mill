'use strict';

// Meta-Test: fuehrt fuer JEDE Datei in js/ `node --check` aus (Syntaxpruefung).
// So ist garantiert, dass alle Module (auch die reinen Browser-/DOM-Module
// wie app.js) syntaktisch fehlerfrei sind.

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

const jsDir = path.join(__dirname, '..', 'js');

test('node --check ist fuer jede js/-Datei fehlerfrei', () => {
  const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0, 'Es sollten js/-Dateien vorhanden sein.');
  for (const file of files) {
    const full = path.join(jsDir, file);
    // Wirft bei Syntaxfehler (Exit != 0) -> Test schlaegt fehl.
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
  }
});
