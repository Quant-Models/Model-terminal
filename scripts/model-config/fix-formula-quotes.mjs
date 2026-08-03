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

let content = readFileSync(filePath, 'utf8');
const lines = content.split('\n');

// Each formula value is the CORRECT LaTeX (single backslashes, single quotes).
// Before writing to TS source, we replace \ -> \\ and ' -> \' to produce a valid TS string literal.
const rawFormulas = {
  // SELF_SUPERVISED: x_t' = \text{Mask}(x_t), \quad \mathcal{L} = \mathbb{E} \left[ \| x_t - \hat{x}_t \|_2^2 \right]
  782: "x_t' = \\text{Mask}(x_t), \\quad \\mathcal{L} = \\mathbb{E} \\left[ \\| x_t - \\hat{x}_t \\|_2^2 \\right]",
  // INTEGRATED_GRADIENTS: \text{IG}_i(x) = (x_i - x_i') \int_{\alpha=0}^1 \frac{\partial F(x' + \alpha(x - x'))}{\partial x_i} d\alpha  
  785: "\\text{IG}_i(x) = (x_i - x_i') \\int_{\\alpha=0}^1 \\frac{\\partial F(x' + \\alpha(x - x'))}{\\partial x_i} d\\alpha",
  // BDT: d\ln r(t) = \left( \theta(t) - \frac{\sigma'(t)}{\sigma(t)} \ln r(t) \right) dt + \sigma(t) dW_t
  872: "d\\ln r(t) = \\left( \\theta(t) - \\frac{\\sigma'(t)}{\\sigma(t)} \\ln r(t) \\right) dt + \\sigma(t) dW_t",
  // VARIANCE_DECOMP: \omega_{jk}(h) = \frac{\sum_{i=0}^{h-1} (e_j' \Theta_i e_k)^2}{\text{Var}(X_{jt} - E[X_{jt} | \varepsilon_{t-h}])}
  933: "\\omega_{jk}(h) = \\frac{\\sum_{i=0}^{h-1} (e_j' \\Theta_i e_k)^2}{\\text{Var}(X_{jt} - E[X_{jt} | \\varepsilon_{t-h}])}",
  // BEKK_GARCH: H_t = C'C + A' \epsilon_{t-1} \epsilon_{t-1}' A + B' H_{t-1} B
  938: "H_t = C'C + A' \\epsilon_{t-1} \\epsilon_{t-1}' A + B' H_{t-1} B",
  // DQN_AGENT: Q(s,a) \leftarrow Q(s,a) + \alpha [r + \gamma \max_{a'} Q(s', a') - Q(s,a)]
  1029: "Q(s,a) \\leftarrow Q(s,a) + \\alpha [r + \\gamma \\max_{a'} Q(s', a') - Q(s,a)]",
  // TD3_AGENT: y = r + \gamma \min_{i=1,2} Q_{\theta_i'}(s', \pi_{\phi_1'}(s') + \epsilon)
  1031: "y = r + \\gamma \\min_{i=1,2} Q_{\\theta_i'}(s', \\pi_{\\phi_1'}(s') + \\epsilon)",
  // INSTRUMENTAL_VAR: \beta_{IV} = (Z'X)^{-1} Z'Y, \quad \text{Cov}(Z, \epsilon) = 0, \quad \text{Cov}(Z, X) \neq 0
  1035: "\\beta_{IV} = (Z'X)^{-1} Z'Y, \\quad \\text{Cov}(Z, \\epsilon) = 0, \\quad \\text{Cov}(Z, X) \\neq 0",
};

for (const [lineStr, rawFormula] of Object.entries(rawFormulas)) {
  const line = parseInt(lineStr);
  const idx = line - 1;
  const indent = lines[idx].match(/^\s+/)[0];
  // Escape for TS string literal: \ -> \\, ' -> \'
  const tsFormula = rawFormula.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  lines[idx] = `${indent}${lineStr.toString().slice(-1)}: '${tsFormula}',`;
  
  console.log(`Line ${line}: formula = ${tsFormula.slice(0, 60)}...`);
}

// Verify
function tsValue(tsStr) {
  let v = '';
  for (let i = 0; i < tsStr.length; i++) {
    if (tsStr[i] === '\\' && i + 1 < tsStr.length) {
      i++;
      if (tsStr[i] === "'") v += "'";
      else if (tsStr[i] === '\\') v += '\\';
      else v += tsStr[i];
    } else {
      v += tsStr[i];
    }
  }
  return v;
}

// Check lines
console.log('\nVerification:');
for (const [lineStr, rawFormula] of Object.entries(rawFormulas)) {
  const line = parseInt(lineStr);
  const idx = line - 1;
  const indent = lines[idx].match(/^\s+/)[0];
  const tsFormula = rawFormula.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const lineContent = `${indent}${lineStr.toString().slice(-1)}: '${tsFormula}',`;
  
  // Extract the formula string from the TS line (between first ' and last ',)
  const q1 = lineContent.indexOf("'");
  const q2 = lineContent.lastIndexOf("'");
  const extracted = lineContent.slice(q1 + 1, q2);
  const runtime = tsValue(extracted);
  
  console.log(`Line ${line}: runtime = ${runtime.slice(0, 50)}...`);
  console.log(`  matches expected: ${runtime === rawFormula}`);
}

content = lines.join('\n');
console.log(`Will write: ${filePath}`);
writeFileSync(filePath, content, 'utf8');
console.log(`\nFixed ${Object.keys(rawFormulas).length} lines`);
