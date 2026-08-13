import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..', '..');
const SCRIPTS_DIR = path.join(REPO_ROOT, 'scripts');
const ARCHIVE_DIR = path.join(SCRIPTS_DIR, 'archive');

/** Active (non-archived) maintenance scripts that must follow path hygiene. */
function listActiveScripts(): string[] {
  if (!existsSync(SCRIPTS_DIR)) return [];
  return readdirSync(SCRIPTS_DIR).filter((f) => /\.(mjs|py)$/.test(f));
}

const ACTIVE = listActiveScripts();

describe('scripts: repo-relative path hygiene', () => {
  it('keeps the expected maintenance script set in scripts/', () => {
    expect(ACTIVE).toContain('validate-model-registry.mjs');
    expect(ACTIVE).toContain('verify-build.mjs');
    expect(ACTIVE).toContain('analyze-bundle.mjs');
    expect(ACTIVE).toContain('check-encoding.py');
    expect(ACTIVE).toContain('repair-encoding.py');
  });

  it('keeps one-off migration scripts archived under scripts/archive/', () => {
    expect(existsSync(ARCHIVE_DIR), 'scripts/archive should exist').toBe(true);
    const archived = readdirSync(ARCHIVE_DIR);
    for (const f of ['generate-param-fields.mjs', 'rebuild-model-config.mjs', 'fix-formula-quotes.mjs']) {
      expect(archived, `expected ${f} in archive/`).toContain(f);
    }
  });

  it('derives the repository root from the script location, never cwd', () => {
    for (const file of ACTIVE) {
      const src = readFileSync(path.join(SCRIPTS_DIR, file), 'utf8');
      const isMjs = file.endsWith('.mjs');
      if (isMjs) {
        expect(src, file).toMatch(/import\.meta\.url|fileURLToPath/);
        expect(src, file).toMatch(/dirname\(__filename\)|parent/);
      } else {
        expect(src, file).toMatch(/__file__/);
        expect(src, file).toMatch(/\.parent/);
      }
    }
  });

  it('enforces an out-of-bounds path guard (assertSafePath) in every ESM script', () => {
    for (const file of ACTIVE.filter((f) => f.endsWith('.mjs'))) {
      const src = readFileSync(path.join(SCRIPTS_DIR, file), 'utf8');
      // Either the script defines the guard itself or it imports the guarded
      // verify-build.mjs analyzer (analyze-bundle.mjs delegates there).
      const guarded =
        /assertSafePath/.test(src) || /from ['"]\.\/verify-build\.mjs['"]/.test(src);
      expect(guarded, `${file}: must define or import assertSafePath`).toBe(true);
    }
  });

  it('contains no hardcoded machine-specific absolute paths in active scripts', () => {
    for (const file of ACTIVE) {
      const src = readFileSync(path.join(SCRIPTS_DIR, file), 'utf8');
      const offenders = src
        .split('\n')
        .map((line, i) => ({ line, i }))
        .filter(({ line }) => !line.trim().startsWith('*') && /([A-Za-z]:[\\/]|\/home\/|\/Users\/|\/mnt\/[A-Za-z])/.test(line))
        .filter(({ line }) => !line.includes('Security Violation') && !line.includes('127.0.0.1'));
      expect(offenders, `${file}: hardcoded absolute paths`).toEqual([]);
    }
  });

  it('guards python repair scripts against writes outside the repo root', () => {
    const repair = readFileSync(path.join(SCRIPTS_DIR, 'repair-encoding.py'), 'utf8');
    expect(repair).toMatch(/is_relative_to/);
  });
});
