import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..', '..');
const SRC_DIR = path.join(REPO_ROOT, 'src');

/**
 * Performance-budget import hygiene.
 *
 * First-load gzip budget depends on heavy third-party libraries shipping ONLY
 * inside dynamically-imported chunks. This suite fails when a static import of
 * a heavy library appears outside the explicit allowlist, preventing silent
 * regressions of the bundle gates enforced by scripts/verify-build.mjs.
 */

const HEAVY_LIBS: { name: string; pattern: RegExp }[] = [
  { name: 'recharts', pattern: /^recharts(\/|$)/ },
  { name: 'echarts/zrender', pattern: /^(echarts|zrender)(\/|$)/ },
  { name: 'katex', pattern: /^katex(\/|$)/ },
  { name: 'react-katex', pattern: /^react-katex$/ },
  { name: 'framer-motion', pattern: /^framer-motion(\/|$)/ },
];

/** Modules whose own chunk is already async-only; they may pin these libs. */
function allowedLibs(relPath: string): Set<string> {
  const allowed = new Set<string>();
  const norm = relPath.replace(/\\/g, '/');
  const base = path.posix.basename(norm);
  if (base === 'EChartsLite.tsx') allowed.add('echarts/zrender');
  if (base === 'Dashboard.tsx' || base === 'LandingHeroCharts.tsx') allowed.add('recharts');
  if (/Workspace\.tsx$/.test(base)) allowed.add('recharts');
  if (base === 'WaterfallChart.tsx') allowed.add('recharts');
  return allowed;
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

/**
 * Data corpora whose .ts modules hold authored code samples as string content.
 * A snippet mentioning "from 'recharts'" is prose, not a module-graph edge;
 * these trees are fetched exclusively via dynamic import anyway.
 */
const CONTENT_CORPUS = [/[/\\]registries[/\\]academy[/\\]/, /[/\\]docs[/\\]/];

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

interface StaticImport {
  clause: string;
  source: string;
}

function extractStaticImports(src: string): StaticImport[] {
  const text = stripComments(src);
  const imports: StaticImport[] = [];
  const re = /import\s+(?!type\s)[^;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const source = m[1] ?? m[2];
    const stmtStart = m.index;
    const stmtEnd = m.index + m[0].length;
    const stmt = text.slice(stmtStart, stmtEnd);
    const clause = stmt.slice(0, stmt.length - (m[1] ? m[1].length + 8 : m[2].length + 2));
    imports.push({ clause, source });
  }
  return imports;
}

/** True when the import clause binds the heavy full `motion` component. */
function bindsFullMotionComponent(clause: string): boolean {
  const body = clause.replace(/^import\s*/, '');
  const cleaned = body.replace(/\bas\s+motion\b/g, '').replace(/\bLazyMotion\b/g, '');
  return /\bmotion\b/.test(cleaned);
}

function relative(file: string): string {
  return path.relative(REPO_ROOT, file);
}

describe('perf budget: heavy-library import hygiene', () => {
  const files = listSourceFiles(SRC_DIR);

  it('scans a non-trivial number of source files', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('never statically imports heavy chart/katex/motion libraries outside async chunks', () => {
    const violations: string[] = [];
    for (const file of files) {
      const rel = relative(file);
      if (CONTENT_CORPUS.some((re) => re.test(rel))) continue;
      const allowed = allowedLibs(rel);
      for (const imp of extractStaticImports(readFileSync(file, 'utf8'))) {
        const hit = HEAVY_LIBS.find((h) => h.pattern.test(imp.source));
        if (!hit) continue;
        if (allowed.has(hit.name)) continue;
        violations.push(`${rel}: static import of '${imp.source}' (${hit.name})`);
      }
    }
    expect(violations, '\n' + violations.join('\n')).toEqual([]);
  });

  it('binds only `m` (never the full `motion` component) from motion/react', () => {
    const violations: string[] = [];
    for (const file of files) {
      const rel = relative(file);
      if (CONTENT_CORPUS.some((re) => re.test(rel))) continue;
      for (const imp of extractStaticImports(readFileSync(file, 'utf8'))) {
        if (!/^motion(\/|$)/.test(imp.source)) continue;
        if (bindsFullMotionComponent(imp.clause)) {
          violations.push(`${rel}: binds full motion component from '${imp.source}'`);
        }
      }
    }
    expect(violations, '\n' + violations.join('\n')).toEqual([]);
  });

  it('keeps LazyMotion(strict) mounted at the app root', () => {
    const main = readFileSync(path.join(SRC_DIR, 'main.tsx'), 'utf8');
    expect(main).toMatch(/<LazyMotion\b[\s\S]*?\bstrict\s*>/);
  });

  it('loads KaTeX JS + CSS only via dynamic import inside MathRenderer', () => {
    const renderer = readFileSync(
      path.join(SRC_DIR, 'components', 'math', 'MathRenderer.tsx'),
      'utf8',
    );
    expect(renderer).toMatch(/import\(\s*['"]katex\/dist\/katex\.min\.css['"]\s*\)/);
    expect(renderer).toMatch(/import\(\s*['"]react-katex['"]\s*\)/);
  });
});
