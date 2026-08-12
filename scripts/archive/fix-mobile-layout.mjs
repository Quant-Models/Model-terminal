import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Historical one-off layout fix (archived). Resolves paths relative to the
// repo root (this file lives in scripts/archive/), never process.cwd().
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const componentsDir = path.join(REPO_ROOT, 'src', 'components');
const files = fs.readdirSync(componentsDir);

let changedCount = 0;

for (const file of files) {
  if (file.endsWith('Workspace.tsx') || file.endsWith('Desk.tsx') || file === 'MathEngineDashboard.tsx') {
    const filePath = path.join(componentsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = false;

    // 1. Root wrapper
    const rootRegex = /<div className=\"([^\"]*custom-scrollbar antialiased)([^\"]*)\"/g;
    content = content.replace(rootRegex, (match, p1, p2) => {
      if (!p2.includes('engine-workspace-wrapper')) {
        modified = true;
        return `<div className=\"${p1} engine-workspace-wrapper${p2}\"`;
      }
      return match;
    });

    // 2. Fluid cards
    const colRegex = /<div className=\"([^\"]*lg:col-span-(?:12|11|10|9|8|7|6|5|4|3|2|1))([^\"]*)\"/g;
    content = content.replace(colRegex, (match, p1, p2) => {
      if (!p2.includes('fluid-card')) {
        modified = true;
        return `<div className=\"${p1} fluid-card${p2}\"`;
      }
      return match;
    });

    // 3. LaTeX Scroll Containers (Fixing flex-wrap directly to avoid unbalanced tags)
    // Replace: <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
    // With: <div className="latex-scroll-container flex items-center justify-center gap-x-8 gap-y-2 px-4" style={{ flexWrap: 'nowrap' }}>
    const flexWrapRegex1 = /<div className=\"(?:flex )?flex-wrap items-center justify-center ([^\"]*)\">/g;
    content = content.replace(flexWrapRegex1, (match, p1) => {
      modified = true;
      return `<div className=\"latex-scroll-container flex items-center justify-center ${p1} px-4\" style={{ flexWrap: 'nowrap' }}>`;
    });

    const flexWrapRegex2 = /<div className=\"([^\"]*) flex-wrap pillar1-classic-typeset\">/g;
    content = content.replace(flexWrapRegex2, (match, p1) => {
      modified = true;
      return `<div className=\"latex-scroll-container ${p1} px-4 pillar1-classic-typeset\" style={{ flexWrap: 'nowrap' }}>`;
    });

    if (modified) {
      fs.writeFileSync(filePath, content, 'utf8');
      changedCount++;
    }
  }
}

console.log(`Modified ${changedCount} files.`);
