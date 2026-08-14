// ============================================================================
// Academy dossier — IMPERMANENT_LOSS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'IMPERMANENT_LOSS',
  name: 'Stochastic Impermanent Loss Model',
  domain: 'DeFi & Crypto Microstructure',
  domainColor: DOMAIN_COLORS['DeFi & Crypto Microstructure'],
  theoreticalContext: 'Impermanent loss (divergence loss) quantifies the opportunity cost of providing liquidity in an AMM versus simply holding the tokens. IL = 2√r/(1+r) - 1 where r = P₁/P₀ is the price ratio. Stochastic models extend this by simulating IL under GBM price paths to compute expected loss distributions.',
  baselineAssumptions: ['Token prices follow geometric Brownian motion.', 'No fee income offset is considered in raw IL calculation.'],
  mathematicalFoundation: ['\\text{IL} = \\frac{2\\sqrt{r}}{1+r} - 1, \\quad r = \\frac{P_1}{P_0}', '\\mathbb{E}[\\text{IL}] = \\int \\text{IL}(r) \\cdot f(r \\mid \\sigma, T) \\, dr'],
  implementationCode: `function impermanentLoss(priceRatio) {
  const sqrtR = Math.sqrt(priceRatio);
  return (2 * sqrtR) / (1 + priceRatio) - 1;
}

function expectedImpermanentLoss(sigma, T, nSimulations, seed) {
  let sumIL = 0;
  const ilSamples = [];
  for (let i = 0; i < nSimulations; i++) {
    const z = normalRandom(seed + i);
    const r = Math.exp(((-0.5 * sigma * sigma) * T) + sigma * Math.sqrt(T) * z);
    const il = impermanentLoss(r);
    ilSamples.push(il);
    sumIL += il;
  }
  ilSamples.sort((a, b) => a - b);
  const meanIL = sumIL / nSimulations;
  const medianIL = ilSamples[Math.floor(nSimulations / 2)];
  const p5IL = ilSamples[Math.floor(0.05 * nSimulations)];
  const p95IL = ilSamples[Math.floor(0.95 * nSimulations)];
  return { meanIL, medianIL, p5IL, p95IL };
}

function normalRandom(seed) {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
}`,
  inputOutputSpec: [
    { input: 'P₀ — initial price, P₁ — final price', output: 'Impermanent loss as % of HODL value' },
    { input: 'Volatility σ, time horizon T', output: 'Expected IL distribution percentiles' },
  ],
  failureModes: [
    { condition: 'Very high volatility (σ > 100%)', consequence: 'IL exceeds 50% of LP position value; fee income unlikely to compensate for divergence loss', mitigation: 'Set maximum volatility threshold for LP allocation; use single-sided concentrated liquidity near current price' },
    { condition: 'One-sided price crash (r → 0 or r → ∞)', consequence: 'IL approaches -50% asymptotically; LP holds only the depreciated token with no upside participation', mitigation: 'Implement stop-loss rebalancing triggers; use range orders that automatically exit position at IL threshold' },
    { condition: 'Fee income not accounted for in raw IL calculation', consequence: 'Underestimates true LP profitability; misleads capital allocation decisions by showing only the cost side', mitigation: 'Always compute net LP return = fees earned + IL; compare against HODL benchmark inclusive of same fee income' },
  ],
};

export default dossier;
