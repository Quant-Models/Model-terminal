import { readFileSync, writeFileSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const filePath = path.join(repoRoot, 'src', 'shared', 'engineModelConfig.ts');

if (!existsSync(filePath)) {
  console.error(`Target file not found: ${filePath}`);
  console.error('Run this script from a checkout of the repository (or with src/shared/engineModelConfig.ts present).');
  process.exit(1);
}

const content = readFileSync(filePath, 'utf8');

// ====== Extract sections before MODEL_PARAM_FIELDS ======
const pFieldComment = '/**\r\n * Parameter field definitions for generic rendering.\r\n * Each entry describes { key, label, defaultVal, step? } for ParamInput.\r\n */';
const beforePFieldsIdx = content.indexOf(pFieldComment);
if (beforePFieldsIdx < 0) throw new Error('Could not find MODEL_PARAM_FIELDS comment');
const beforePFields = content.slice(0, beforePFieldsIdx);

// ====== Parse MODEL_DEFAULT_PARAMS ======
const dpStart = content.indexOf('export const MODEL_DEFAULT_PARAMS');
const dpOpenBrace = content.indexOf('{', dpStart);
let dpDepth = 0, dpInSingle = false, dpInDouble = false;
let dpCloseBrace = dpOpenBrace;
for (let i = dpOpenBrace; i < content.length; i++) {
  const ch = content[i];
  if (ch === "'" && !dpInDouble) dpInSingle = !dpInSingle;
  if (ch === '"' && !dpInSingle) dpInDouble = !dpInDouble;
  if (!dpInSingle && !dpInDouble) {
    if (ch === '{') dpDepth++;
    if (ch === '}') dpDepth--;
    if (dpDepth === 0) { dpCloseBrace = i; break; }
  }
}
const defaultParamsBody = content.slice(dpOpenBrace + 1, dpCloseBrace);

const defaults = {};
const paramRegex = /^\s+(\w+):\s*\{(.+?)\},?\s*$/gm;
let m;
while ((m = paramRegex.exec(defaultParamsBody)) !== null) {
  const key = m[1];
  const paramsStr = m[2];
  const params = {};
  const pairRegex = /(\w+):\s*([^,}]+)/g;
  let p;
  while ((p = pairRegex.exec(paramsStr)) !== null) {
    params[p[1]] = p[2].trim();
  }
  defaults[key] = params;
}

// ====== Parse MODEL_FORMULA_MAP ======
const formulaStart = content.indexOf('export const MODEL_FORMULA_MAP');
const formulaOpenBrace = content.indexOf('{', formulaStart);
// Find the actual closing }; by looking for the last }; before MODEL_PARAM_FIELDS
const pFieldsDecl = content.indexOf('export const MODEL_PARAM_FIELDS');
const formulaSection = content.slice(formulaOpenBrace, pFieldsDecl);
const lastClose = formulaSection.lastIndexOf('\n};');
const formulaCloseBrace = formulaOpenBrace + lastClose + 1; // position of }
const formulaBody = content.slice(formulaOpenBrace + 1, formulaCloseBrace);

const formulas = {};
// Use a simple regex-based approach that handles multi-line values
const fRaw = content.slice(formulaOpenBrace + 1, formulaCloseBrace);
// Split by lines and reconstruct value strings
const flines = fRaw.split('\n');
let currentKey = null;
let currentVal = null;
let inVal = false;
for (const fl of flines) {
  const trimmed = fl.trim();
  if (!trimmed || trimmed.startsWith('//')) continue;

  const keyMatch = fl.match(/^\s*(\w+):\s*'/);
  if (keyMatch) {
    // Save previous
    if (currentKey !== null && currentVal !== null) {
      formulas[currentKey] = currentVal;
    }
    currentKey = keyMatch[1];
    // Extract after opening quote
    const afterQuote = fl.slice(fl.indexOf("'") + 1);
    currentVal = afterQuote;
    // Check if value is complete on this line (ends with ' before end)
    const closeIdx = findCloseQuote(afterQuote);
    if (closeIdx >= 0) {
      // Value is complete on this line
      formulas[currentKey] = afterQuote.slice(0, closeIdx);
      currentKey = null;
      currentVal = null;
    }
    // else: value continues on next line, inVal stays true
    continue;
  }
  
  // Continuation of a multi-line value
  if (currentKey !== null && currentVal !== null) {
    currentVal += '\n' + fl;
    const closeIdx = findCloseQuote(currentVal);
    if (closeIdx >= 0) {
      formulas[currentKey] = currentVal.slice(0, closeIdx);
      currentKey = null;
      currentVal = null;
    }
  }
}
// Don't forget last one
if (currentKey !== null && currentVal !== null) {
  const closeIdx = findCloseQuote(currentVal);
  if (closeIdx >= 0) {
    formulas[currentKey] = currentVal.slice(0, closeIdx);
  }
}

function findCloseQuote(s) {
  let i = 0;
  while (i < s.length) {
    if (s[i] === '\\') { i += 2; continue; }
    if (s[i] === "'") return i;
    i++;
  }
  return -1;
}

console.log('Formula matched:', Object.keys(formulas).length, 'out of expected ~322');

// ====== Parse MODEL_DESK_MAP ======
const dmStart = content.indexOf('export const MODEL_DESK_MAP');
const dmOpenBrace = content.indexOf('{', dmStart);
let dmDepth = 0, dmInSingle = false, dmInDouble = false;
let dmCloseBrace = dmOpenBrace;
for (let i = dmOpenBrace; i < content.length; i++) {
  const ch = content[i];
  if (ch === "'" && !dmInDouble) dmInSingle = !dmInSingle;
  if (ch === '"' && !dmInSingle) dmInDouble = !dmInDouble;
  if (!dmInSingle && !dmInDouble) {
    if (ch === '{') dmDepth++;
    if (ch === '}') dmDepth--;
    if (dmDepth === 0) { dmCloseBrace = i; break; }
  }
}
const deskMapBody = content.slice(dmOpenBrace + 1, dmCloseBrace);
const deskAssignment = {};
const deskRegex = /^\s+(\w+):\s*'([^']+)'/gm;
while ((m = deskRegex.exec(deskMapBody)) !== null) {
  deskAssignment[m[1]] = m[2];
}

// ====== Generate full MODEL_PARAM_FIELDS ======
function toLabel(name) {
  const special = {
    'S0': 'S\u2080', 'K': 'K', 'T': 'T', 'r': 'r', 'q': 'q', 'b': 'b', 'a': 'a', 'p': 'p', 'd': 'd',
    'rf': 'Rf', 'eps': 'EPS', 'wacc': 'WACC', 'fcff': 'FCFF', 'fcfe': 'FCFE',
    'ebit': 'EBIT', 'eva': 'EVA', 'nopat': 'NOPAT',
    'pca': 'PCA', 'ica': 'ICA', 'apt': 'APT', 'var': 'VaR', 'cvar': 'CVaR',
    'cppi': 'CPPI', 'obpi': 'OBPI', 'ddm': 'DDM', 'dcf': 'DCF', 'apv': 'APV',
    'hjm': 'HJM', 'bdt': 'BDT', 'lmm': 'LMM', 'xva': 'XVA', 'cva': 'CVA',
    'dva': 'DVA', 'fva': 'FVA', 'sabr': 'SABR', 'dupire': 'Dupire', 'merton': 'Merton',
    'bates': 'Bates', 'heston': 'Heston', 'nandi': 'Nandi', 'volga': 'Volga',
    'arima': 'ARIMA', 'garch': 'GARCH', 'arch': 'ARCH', 'harrv': 'HARRV',
    'bekk': 'BEKK', 'dcc': 'DCC', 'vecm': 'VECM', 'svar': 'SVAR',
    'varma': 'VARMA', 'sarima': 'SARIMA', 'hmm': 'HMM', 'hurst': 'Hurst',
    'copula': 'Copula', 'kelly': 'Kelly', 'mvo': 'MVO', 'hrp': 'HRP',
    'erc': 'ERC', 'alm': 'ALM', 'lstm': 'LSTM', 'gan': 'GAN', 'vae': 'VAE',
    'ae': 'AE', 'tcn': 'TCN', 'gnn': 'GNN', 'rl': 'RL', 'lr': 'LR',
    'svm': 'SVM', 'mc': 'MC', 'qsvc': 'QSVC', 'pinn': 'PINN', 'tda': 'TDA',
    'gpt': 'GPT', 'bert': 'BERT', 'ma': 'MA', 'lime': 'LIME', 'shap': 'SHAP',
    'capm': 'CAPM', 'ccapm': 'CCAPM', 'icapm': 'ICAPM', 'ab': 'AB',
    'ppo': 'PPO', 'sac': 'SAC', 'dqn': 'DQN', 'ddpg': 'DDPG', 'td3': 'TD3',
    'esg': 'ESG', 'lda': 'LDA',
  };
  return name
    .split('_')
    .map(w => {
      const lower = w.toLowerCase();
      if (special[lower]) return special[lower];
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function fmtVal(val) {
  if (val === 'true' || val === 'false') return val;
  if (!isNaN(Number(val))) return val;
  if (val.startsWith("'") || val.startsWith('"')) return val;
  return `'${val}'`;
}

// Generate all param fields
let allParamFields = '';
const allModelKeys = Object.keys(defaults);
for (const key of allModelKeys) {
  const params = defaults[key];
  if (!params) continue;
  allParamFields += `  ${key}: [\n`;
  for (const [pName, pVal] of Object.entries(params)) {
    allParamFields += `    { key: '${pName}', label: '${toLabel(pName)}', defaultVal: ${fmtVal(pVal)} },\n`;
  }
  allParamFields += `  ],\n`;
}

// ====== Generate DESKS export ======
const deskOrder = [
  'Desk 1: Stochastic',
  'Desk 2: Numerical',
  'Desk 3: Machine Learning',
  'Desk 4: Risk & Factor',
  'Desk 5: Option Pricing',
  'Desk 6: Fixed Income',
  'Desk 7: Advanced Volatility',
  'Desk 8: Time-Series & Stats',
  'Desk 9: Portfolio Optimization',
  'Desk 10: Bleeding Edge',
];

const modelsByDesk = {};
for (const [model, desk] of Object.entries(deskAssignment)) {
  if (!modelsByDesk[desk]) modelsByDesk[desk] = [];
  modelsByDesk[desk].push(model);
}

let desksExport = 'export const DESKS = [\n';
for (const desk of deskOrder) {
  const models = modelsByDesk[desk] || [];
  desksExport += '  {\n';
  desksExport += `    name: '${desk}',\n`;
  desksExport += '    models: [\n';
  for (const model of models) {
    const rawFormula = formulas[model] || '';
    // Escape backslashes and single quotes for JS string literal
    const escapedFormula = rawFormula.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    desksExport += `      { id: '${model}', formula: '${escapedFormula}' },\n`;
  }
  desksExport += '    ],\n';
  desksExport += '  },\n';
}
desksExport += '];\n';

// ====== Assemble file ======
const result = beforePFields + pFieldComment + '\n' +
  'export const MODEL_PARAM_FIELDS: Record<string, { key: string; label: string; defaultVal: number | string; step?: number }[]> = {\n' +
  allParamFields.trimEnd() + '\n' +
  '};\n' +
  '\n' +
  desksExport;

console.log(`Will write: ${filePath}`);
writeFileSync(filePath, result, 'utf8');

console.log(`Generated MODEL_PARAM_FIELDS with ${allModelKeys.length} model entries`);
console.log(`Generated DESKS with ${deskOrder.length} desks`);
console.log(`Total lines: ${result.split('\n').length}`);
console.log('File written successfully');
