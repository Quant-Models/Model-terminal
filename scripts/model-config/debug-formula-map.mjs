import { readFileSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const filePath = path.join(repoRoot, 'src', 'shared', 'engineModelConfig.ts');

if (!existsSync(filePath)) {
  console.error(`Target file not found: ${filePath}`);
  console.error('Run this script from a checkout of the repository (or with src/shared/engineModelConfig.ts present).');
  process.exit(1);
}

const c = readFileSync(filePath, 'utf8');

const fStart = c.indexOf('export const MODEL_FORMULA_MAP');
const fOpen = c.indexOf('{', fStart);

const pFieldsDecl = c.indexOf('export const MODEL_PARAM_FIELDS');
const formulaSection = c.slice(fOpen, pFieldsDecl);
const lastClose = formulaSection.lastIndexOf('\n};');
const fClose = fOpen + lastClose + 1;
const fRaw = c.slice(fOpen + 1, fClose);

console.log('fRaw starts with:', JSON.stringify(fRaw.slice(0, 200)));
console.log('fRaw ends with:', JSON.stringify(fRaw.slice(-200)));
console.log('fRaw length:', fRaw.length);

// Simple test: count occurrences of ': ' followed by '
let count = 0;
let pos = 0;
while (true) {
  let idx = fRaw.indexOf("': '", pos);
  if (idx < 0) break;
  count++;
  pos = idx + 1;
}
console.log("Count of ': ' patterns:", count);

// Try the parser step by step
let fPos = 0;
let iter = 0;
while (fPos < fRaw.length && iter < 5) {
  iter++;
  let rest = fRaw.slice(fPos);
  console.log("--- Iteration " + iter + ", fPos=" + fPos + " ---");
  console.log('rest (first 100):', JSON.stringify(rest.slice(0, 100)));

  // Check for comment
  const nlMatch = rest.match(/^\s*\/\/.*$/m);
  if (nlMatch && nlMatch.index === 0) {
    console.log('Skipping comment, match end at:', nlMatch[0].length);
    const nlIdx = rest.indexOf('\n', nlMatch.index);
    fPos += nlIdx + 1;
    console.log('After skip, fPos:', fPos);
    continue;
  }

  const keyMatch = rest.match(/^\s*(\w+):\s*'/);
  if (!keyMatch) {
    console.log('No key match found');
    break;
  }
  console.log('Key found:', keyMatch[1], 'at index:', keyMatch.index, 'full match:', keyMatch[0]);

  // valStart = position of opening '
  let valStart = fPos + keyMatch.index + keyMatch[0].lastIndexOf("'") + 1;
  console.log('valStart at fPos offset:', valStart - fPos);
  let valEnd = valStart;

  while (valEnd < fRaw.length) {
    if (fRaw[valEnd] === '\\') {
      valEnd += 2;
      continue;
    }
    if (fRaw[valEnd] === "'") {
      console.log('Closing quote at', valEnd, 'val length:', valEnd - valStart);
      break;
    }
    valEnd++;
  }

  if (valEnd < fRaw.length && fRaw[valEnd] === "'") {
    const formula = fRaw.slice(valStart, valEnd);
    console.log('Formula:', formula.slice(0, 80));
    fPos = valEnd + 1;
    // Skip trailing comma and whitespace
    while (fPos < fRaw.length && (fRaw[fPos] === ',' || fRaw[fPos] === ' ' || fRaw[fPos] === '\n' || fRaw[fPos] === '\r')) fPos++;
  } else {
    console.log('No closing quote found');
    fPos = fRaw.length;
  }
}
