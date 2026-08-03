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

// Parse MODEL_DEFAULT_PARAMS
const defaultParamsMatch = content.match(/export const MODEL_DEFAULT_PARAMS[\s\S]*?=\s*\{([\s\S]*?)\};/);
if (!defaultParamsMatch) throw new Error('Could not find MODEL_DEFAULT_PARAMS');
const defaultParamsBody = defaultParamsMatch[1];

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

// Find MODEL_PARAM_FIELDS with brace counting
const pFieldsStart = content.indexOf('export const MODEL_PARAM_FIELDS');
if (pFieldsStart === -1) throw new Error('Could not find MODEL_PARAM_FIELDS');
const openBrace = content.indexOf('{', pFieldsStart);
let depth = 0;
let inSingle = false, inDouble = false;
let closeIdx = openBrace;
for (let i = openBrace; i < content.length; i++) {
  const ch = content[i];
  if (ch === "'" && !inDouble) inSingle = !inSingle;
  if (ch === '"' && !inSingle) inDouble = !inDouble;
  if (!inSingle && !inDouble) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (depth === 0) { closeIdx = i; break; }
  }
}

const paramFieldsBody = content.slice(openBrace + 1, closeIdx);
const existingParamFieldsKeys = new Set();
const existingRegex = /^\s+(\w+):/gm;
while ((m = existingRegex.exec(paramFieldsBody)) !== null) {
  existingParamFieldsKeys.add(m[1]);
}

const missingKeys = Object.keys(defaults).filter(k => !existingParamFieldsKeys.has(k));
console.log(`Total model keys: ${Object.keys(defaults).length}`);
console.log(`Already in PARAM_FIELDS: ${existingParamFieldsKeys.size}`);
console.log(`Missing: ${missingKeys.length}`);

function toLabel(name) {
  if (name === 'S0') return 'S\u2080';
  if (name === 'K') return 'K';
  if (name === 'T') return 'T';
  if (name === 'r') return 'r';
  if (name === 'q') return 'q';
  if (name === 'b') return 'b';
  if (name === 'a') return 'a';
  if (name === 'p') return 'p';
  if (name === 'd') return 'd';
  const special = {
    'rf': 'Rf', 'eps': 'EPS', 'wacc': 'WACC', 'fcff': 'FCFF', 'fcfe': 'FCFE',
    'ebit': 'EBIT', 'eva': 'EVA', 'nopat': 'NOPAT',
    'pca': 'PCA', 'ica': 'ICA', 'apt': 'APT', 'var': 'VaR', 'cvar': 'CVaR',
    'cppi': 'CPPI', 'obpi': 'OBPI', 'ddm': 'DDM', 'dcf': 'DCF', 'apv': 'APV',
    'hjm': 'HJM', 'bdt': 'BDT', 'lmm': 'LMM', 'xva': 'XVA', 'cva': 'CVA',
    'dva': 'DVA', 'fva': 'FVA', 'sabr': 'SABR',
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
    'esg': 'ESG', 'lda': 'LDA', 'gjrgarch': 'GJR-GARCH', 'egarch': 'EGARCH',
    'igarch': 'IGARCH', 'figarch': 'FIGARCH', 'aparch': 'APARCH', 'cgarch': 'CGARCH',
    'dupire': 'Dupire', 'merton': 'Merton', 'bates': 'Bates', 'heston': 'Heston',
    'nandi': 'Nandi', 'volga': 'Volga', 'var': 'VaR',
  };
  return name
    .split('_')
    .map(w => {
      const lower = w.toLowerCase();
      if (special[lower]) return special[lower];
      if (w === 'S0') return 'S\u2080';
      if (w === 'K') return 'K';
      if (w === 'T') return 'T';
      if (w === 'r') return 'r';
      if (w === 'q') return 'q';
      if (w === 'b') return 'b';
      if (w === 'a') return 'a';
      if (w === 'p') return 'p';
      if (w === 'd') return 'd';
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

const deskOrder = [
  ['VAR','CAPM','FAMA_FRENCH_5','PCA','PARAMETRIC_VAR','HISTORICAL_VAR','MONTE_CARLO_VAR','INCREMENTAL_VAR','COMPONENT_VAR','STRESSED_VAR','EXPECTED_SHORTFALL','SPECTRAL_RISK','MARGINAL_CONTRIB','RISK_BUDGETING','ICAPM','CCAPM','SINGLE_INDEX','TREYNOR_BLACK','HAMADA','MARKET_MODEL','ARBITRAGE_FREE_APT','PCA_FACTOR','ICA_FACTOR','STATISTICAL_FACTOR','MACRO_FACTOR','FUNDAMENTAL_FACTOR','BARRA_FACTOR','STOCHASTIC_DISCOUNT','CONSUMPTION_CAPM','PRODUCTION_CAPM','T_MODEL','BUTLER_PINKERTON','WILLKIE','LATENT_FACTOR','FACTOR_MIMICKING','MACRO_RISK_FACTOR','FAMAFRENCH_3_MONTHLY','CARHART_STYLE', 'Desk 4: Risk & Factor'],
  ['BLACK_SCHOLES','BINOMIAL','MERTON_JUMP','BARRIER_OPTION','ASIAN_OPTION','LOOKBACK_OPTION','CHOOSER_OPTION','COMPOUND_OPTION','BASKET_OPTION','SPREAD_OPTION','QUANTO_OPTION','EXCHANGE_OPTION','BINARY_OPTION','POWER_OPTION','CLrQUET_OPTION','LADDER_OPTION','RAINBOW_OPTION','FORWARD_START','GAP_OPTION','JARROW_RUDD','BJERKSUND_STENSLAND','ROLL_GESKE_WHALEY','BARONE_ADESI_WHALEY','BLACK_APPROX','CORRIDOR_OPTION', 'Desk 5: Option Pricing'],
  ['VASICEK','CIR','HULL_WHITE','HJM','BDT','CHEN_MODEL','G2_PLUS_PLUS','CHEYETTE','LMM','MULTI_CURVE','CVA_PRICING','XVA','CORRIDOR_VARIANCE_SWAP','VOL_SWAP_REPLICATION','DIVIDEND_SWAP','TOTAL_RETURN_SWAP','YIELD_BOOTSTRAP','SMITH_WILSON', 'Desk 6: Fixed Income'],
  ['SABR','DUPIRE','MERTON','LOCAL_VOL','JUMP_DIFFUSION','BATES','HESTON_NANDI','VANNA_VOLGA','VARIANCE_SWAP','VOLATILITY_SWAP','DUPIRE_LOCAL_VOL', 'Desk 7: Advanced Volatility'],
  ['ARIMA','HMM_REGIME','HURST','COPULA','PAIRS_TRADING','ARMA','AR','MA','SARIMA','VARMA','VECM','SVAR','BAYESIAN_VAR','STATE_SPACE','KALMAN_FILTER','EXTENDED_KALMAN','UNSCENTED_KALMAN','PARTICLE_FILTER','STRUCTURAL_TS','BAYESIAN_STRUCTURAL','GAUSSIAN_COPULA','T_COPULA','CLAYTON_COPULA','GUMBEL_COPULA','FRANK_COPULA','ARCH','HARRV','HIGH_FREQ_VOL','JUMP_DETECTION','BIPOWER_VARIATION','GRANGER_CAUSALITY','IMPULSE_RESPONSE','VARIANCE_DECOMP','COINTEGRATION_JOHANSEN','COINTEGRATION_EG','DYNAMIC_COND_CORR','CONSTANT_COND_CORR','BEKK_GARCH','DCC_GARCH','WAVELET_ANALYSIS','COPULA_MODEL','MARKOV_JUMP','LOOP_PCA', 'Desk 8: Time-Series & Stats'],
  ['KELLY','BLACK_LITTERMAN','CVAR_OPT','APT','MVO','HRP','RISK_PARITY','CONSTANT_WEIGHT','EQUAL_WEIGHT','MIN_VARIANCE','MAX_DIVERSIFICATION','MAX_DIVERSIFICATION_RATIO','MOST_DIVERSIFIED','MIN_CORRELATION','EQUAL_RISK_CONTRIB','RISK_EFFICIENT','ERC_PORTFOLIO','WEIGHTED_RISK_PARITY','BLACK_LITTERMAN_VIEWS','BAYESIAN_PORTFOLIO','RESAMPLED_EFFICIENCY','MONTE_CARLO_PORTFOLIO','FACTOR_PORTFOLIO','PORTFOLIO_REBALANCE','TAX_AWARE','GOAL_BASED','LIABILITY_DRIVEN','SURPLUS_OPT','ALM_MODEL','STRESS_TESTING','REVERSE_STRESS','SENSITIVITY_ANALYSIS','SCENARIO_ANALYSIS','DRAWDOWN_CTRL','MAX_DRAWDOWN','CONDITIONAL_DRAWDOWN','OMEGA_RATIO','SORTINO_RATIO','CALMAR_RATIO','INFORMATION_RATIO','TREYNOR_RATIO','SHARPE_RATIO','MERTON_PORTFOLIO','CPPI','OBPI','VAULT_PROTECTION','FAMILY_OFFICE','ENDOWMENT_MODEL','PENSION_ALM','DDM','DCF','APV','FCFE','FCFF','EVA', 'Desk 9: Portfolio Optimization'],
  ['PINN','TDA','QSVC','TIME_GAN','RL_HEDGER','PHYSICS_INFORMED_NN','TOPOLOGICAL_DATA','QUANTUM_SVC','QUANTUM_MC','QUANTUM_AE','QUANTUM_OPT','QUANTUM_OPTION','QUANTUM_RISK','QUANTUM_VAR','DEEP_HEDGING_RL','MULTI_AGENT_RL','INVERSE_RL','META_LEARNING','LARGE_ORDER_RL','RL_PORTFOLIO','RL_OPTIONS_HEDGE','RL_MARKET_MAKING','MODEL_BASED_RL','WORLD_MODEL','ACTOR_CRITIC','SAC_ALGORITHM','PPO_ALGORITHM','DQN_AGENT','DDPG_AGENT','TD3_AGENT','CAUSAL_INFERENCE','CAUSAL_DISCOVERY','CAUSAL_DO_CALC','INSTRUMENTAL_VAR','DIFFERENCE_IN_DIFF','REGRESSION_DISCONTINUITY','SYNTHETIC_CONTROL','A_B_TESTING','BAYESIAN_AB','CONFIDENCE_INTERVALS','HYPOTHESIS_TESTING','EXPERIMENTAL_DESIGN','ANTIGRAVITY', 'Desk 10: Bleeding Edge'],
];

let output = '';
for (const group of deskOrder) {
  const deskLabel = group[group.length - 1];
  const models = group.slice(0, -1);
  output += `\n  // ========== ${deskLabel} ==========\n`;
  for (const modelName of models) {
    if (!defaults[modelName]) { console.warn(`SKIP ${modelName} (no defaults)`); continue; }
    const params = defaults[modelName];
    output += `  ${modelName}: [\n`;
    for (const [pName, pVal] of Object.entries(params)) {
      output += `    { key: '${pName}', label: '${toLabel(pName)}', defaultVal: ${fmtVal(pVal)} },\n`;
    }
    output += `  ],\n`;
  }
}

// Insert before the closing of MODEL_PARAM_FIELDS
const before = content.slice(0, closeIdx);
const after = content.slice(closeIdx);
const result = before + '\n' + output.trimEnd() + '\n' + after;
console.log(`Will write: ${filePath}`);
writeFileSync(filePath, result, 'utf8');

// Count total param field entries
const newKeys = [];
for (const g of deskOrder) { newKeys.push(...g.slice(0, -1)); }
console.log(`Appended ${newKeys.filter(k => defaults[k]).length} model entries to MODEL_PARAM_FIELDS`);
console.log('File written successfully');
