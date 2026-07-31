// ============================================================================
// commodities — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const COMMODITIES_DOCS: Record<string, ModelDoc> = {


  OU_JUMP: {
    modelId: 'OU_JUMP',
    title: 'Ornstein-Uhlenbeck Jump Diffusion',
    domain: 'Commodities & Energy',
    proofs: [
      'dS_t = θ(μ - S_t)dt + σdW_t + J_t·dN_t',
      'J_t ~ N(μ_J, σ_J²) (jump size distribution)',
      'N_t ~ Poisson(λ) (jump arrival process)',
      'Combines mean reversion with jump discontinuities',
    ],
    params: [
      { symbol: 'theta', name: 'Theta', definition: 'Mean reversion speed', typicalRange: '0.1 - 5.0', unit: 'Coefficient' },
      { symbol: 'mu', name: 'Mu', definition: 'Long-run mean level', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'sigma', name: 'Sigma', definition: 'Diffusion volatility', typicalRange: '1 - 20', unit: 'USD' },
      { symbol: 'jumpIntensity', name: 'Jump Intensity (λ)', definition: 'Poisson jump arrival rate', typicalRange: '0.01 - 1.0', unit: 'Jumps/time' },
      { symbol: 'jumpMean', name: 'Jump Mean (μ_J)', definition: 'Mean jump size', typicalRange: '-20 - 20', unit: 'USD' },
      { symbol: 'jumpStd', name: 'Jump Std (σ_J)', definition: 'Jump size volatility', typicalRange: '1 - 10', unit: 'USD' },
      { symbol: 'dt', name: 'Time Step', definition: 'Simulation time step', typicalRange: '0.001 - 0.1', unit: 'Years' },
      { symbol: 'nSteps', name: 'Steps', definition: 'Number of simulation steps', typicalRange: '100 - 5000', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'The Pricing of Options on Assets with Jumps', authors: 'R. C. Merton', year: 1976, description: 'Introduced jump-diffusion processes for modeling sudden price movements.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'OU Jump Simulation',
        code: `import numpy as np

def ou_jump_simulate(S0, theta, mu, sigma, jump_int, jump_mean, jump_std, dt, n_steps):
    prices = [S0]
    for _ in range(n_steps):
        dW = np.random.normal(0, np.sqrt(dt))
        jumps = np.random.poisson(jump_int * dt)
        jump_size = np.random.normal(jump_mean * jumps, jump_std * np.sqrt(jumps))
        dS = theta * (mu - prices[-1]) * dt + sigma * dW + jump_size
        prices.append(prices[-1] + dS)
    return np.array(prices)`,
      },
    ],
  },


  CRACK_SPREAD: {
    modelId: 'CRACK_SPREAD',
    title: 'Crack Spread (Refining Margin)',
    domain: 'Commodities & Energy',
    proofs: [
      'CrackSpread = P_gas·R_gas + P_heat·R_heat - P_crude·R_crude',
      'Represents refinery margin: output products minus crude input',
      'Typically 3:2:1 ratio (3 bbl crude → 2 bbl gasoline + 1 bbl heating oil)',
      'Spread trade: long products, short crude (or vice versa)',
    ],
    params: [
      { symbol: 'crudePrice', name: 'Crude Price', definition: 'WTI/Brent crude price', typicalRange: '30 - 150', unit: 'USD/bbl' },
      { symbol: 'gasolinePrice', name: 'Gasoline Price', definition: 'RBOB gasoline price', typicalRange: '1 - 5', unit: 'USD/gal' },
      { symbol: 'heatingOilPrice', name: 'Heating Oil Price', definition: 'Heating oil price', typicalRange: '1 - 5', unit: 'USD/gal' },
      { symbol: 'crackRatio', name: 'Crack Ratio', definition: 'Typical 3:2:1 ratio', typicalRange: '2 - 4', unit: 'Ratio' },
      { symbol: 'T', name: 'Maturity', definition: 'Contract maturity', typicalRange: '1 - 24', unit: 'Months' },
    ],
    whitepapers: [
      { title: 'Energy Trading & Risk Management', authors: 'R. Carmona', year: 2019, description: 'Comprehensive treatment of energy derivatives including crack spread pricing.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Crack Spread',
        code: `def crack_spread(crude, gasoline, heating_oil, gas_ratio=2, heat_ratio=1, crude_ratio=3):
    return gasoline * gas_ratio + heating_oil * heat_ratio - crude * crude_ratio`,
      },
    ],
  },


  SPARK_SPREAD: {
    modelId: 'SPARK_SPREAD',
    title: 'Spark Spread (Power Generation Margin)',
    domain: 'Commodities & Energy',
    proofs: [
      'SparkSpread = P_power - HR × P_gas - EC',
      'HR = heat rate (efficiency of power plant)',
      'EC = emission cost (carbon/NOx permits)',
      'Represents gas-fired power plant margin',
    ],
    params: [
      { symbol: 'gasPrice', name: 'Gas Price', definition: 'Natural gas price', typicalRange: '1 - 15', unit: 'USD/MMBtu' },
      { symbol: 'powerPrice', name: 'Power Price', definition: 'Electricity price', typicalRange: '20 - 200', unit: 'USD/MWh' },
      { symbol: 'heatRate', name: 'Heat Rate', definition: 'Plant efficiency (MMBtu/MWh)', typicalRange: '6 - 12', unit: 'MMBtu/MWh' },
      { symbol: 'emissionCost', name: 'Emission Cost', definition: 'Carbon/emissions permit cost', typicalRange: '0 - 100', unit: 'USD/MWh' },
      { symbol: 'T', name: 'Maturity', definition: 'Contract maturity', typicalRange: '1 - 24', unit: 'Months' },
    ],
    whitepapers: [
      { title: 'Energy Derivatives: Pricing and Risk Management', authors: 'L. Clewlow, C. Strickland', year: 2000, description: 'Framework for pricing energy derivatives including spark and dark spreads.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Spark Spread',
        code: `def spark_spread(power_price, gas_price, heat_rate, emission_cost=0):
    return power_price - heat_rate * gas_price - emission_cost`,
      },
    ],
  },


  GIBSON_SCHWARTZ: {
    modelId: 'GIBSON_SCHWARTZ',
    title: 'Gibson-Schwartz Two-Factor Model',
    domain: 'Commodities & Energy',
    proofs: [
      'dS_t = κ(α - δ_t - S_t)dt + σ_S·dW_t¹',
      'dδ_t = κ_δ(α_δ - δ_t)dt + σ_δ·dW_t²',
      'δ_t = convenience yield (cost of carry)',
      'Two-factor: spot price + convenience yield',
    ],
    params: [
      { symbol: 'S0', name: 'Initial Spot', definition: 'Starting spot price', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'delta0', name: 'Initial Convenience Yield', definition: 'Starting convenience yield', typicalRange: '0.01 - 0.30', unit: 'Decimal' },
      { symbol: 'kappa', name: 'Kappa', definition: 'Mean reversion speed of spot', typicalRange: '0.1 - 5.0', unit: 'Coefficient' },
      { symbol: 'alpha', name: 'Alpha', definition: 'Long-run spot mean', typicalRange: '10 - 200', unit: 'USD' },
      { symbol: 'sigmaS', name: 'Sigma S', definition: 'Spot volatility', typicalRange: '0.1 - 0.8', unit: 'Decimal' },
      { symbol: 'sigmaDelta', name: 'Sigma Delta', definition: 'Convenience yield volatility', typicalRange: '0.05 - 0.50', unit: 'Decimal' },
      { symbol: 'rho', name: 'Rho', definition: 'Spot-convenience yield correlation', typicalRange: '-1.0 - 0', unit: 'Correlation' },
      { symbol: 'T', name: 'Maturity', definition: 'Time to maturity', typicalRange: '0.25 - 5', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'The Pricing of Commodity Contracts with Diffusion Variables', authors: 'K. J. Gibson, E. S. Schwartz', year: 1990, description: 'Two-factor model for commodity pricing with stochastic convenience yield.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Gibson-Schwartz MC',
        code: `import numpy as np

def gibson_schwartz_mc(S0, delta0, kappa, alpha, sigma_s, sigma_d, rho, T, n_steps=100, n_paths=5000):
    dt = T / n_steps
    S = np.full(n_paths, S0)
    delta = np.full(n_paths, delta0)
    for _ in range(n_steps):
        z1 = np.random.standard_normal(n_paths)
        z2 = rho * z1 + np.sqrt(1-rho**2) * np.random.standard_normal(n_paths)
        S = S + kappa * (alpha - delta - S) * dt + sigma_s * np.sqrt(dt) * z1 * S
        delta = delta + 0.1 * (0.05 - delta) * dt + sigma_d * np.sqrt(dt) * z2
    return S.mean()`,
      },
    ],
  },
};
