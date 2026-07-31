// ============================================================================
// defi — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const DEFI_DOCS: Record<string, ModelDoc> = {


  CPMM: {
    modelId: 'CPMM',
    title: 'Constant Product Market Maker',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'x · y = k (constant product invariant)',
      'Δy = y · Δx / (x + Δx) (output for given input)',
      'Price = y / x (marginal price)',
      'Impermanent loss: IL = 2√r / (1+r) - 1, r = P₁/P₀',
    ],
    params: [
      { symbol: 'xReserve', name: 'X Reserve', definition: 'Token X reserve in pool', typicalRange: '10 - 10000000', unit: 'Tokens' },
      { symbol: 'yReserve', name: 'Y Reserve', definition: 'Token Y reserve in pool', typicalRange: '10 - 10000000', unit: 'Tokens' },
      { symbol: 'fee', name: 'Fee', definition: 'Swap fee percentage', typicalRange: '0.001 - 0.01', unit: 'Decimal' },
      { symbol: 'dx', name: 'Input Amount', definition: 'Amount of token X to swap', typicalRange: '0.01 - 100000', unit: 'Tokens' },
    ],
    whitepapers: [
      { title: 'Uniswap V2 Core', authors: 'Hayden Adams, Noah Zinsmeister, et al.', year: 2020, description: 'Implemented the constant product formula for decentralized token swaps.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'CPMM Swap',
        code: `def cpmm_swap(x_reserve, y_reserve, dx, fee=0.003):
    dx_after_fee = dx * (1 - fee)
    dy = y_reserve * dx_after_fee / (x_reserve + dx_after_fee)
    new_x = x_reserve + dx_after_fee
    new_y = y_reserve - dy
    price = new_y / new_x
    return dy, price`,
      },
    ],
  },


  CONCENTRATED_LIQUIDITY: {
    modelId: 'CONCENTRATED_LIQUIDITY',
    title: 'Concentrated Liquidity (Uniswap V3)',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'L = Δy / (√p_u - √p_l) (liquidity in range)',
      'V₀ = L / √p₀ (value at current price)',
      'V₁ = L / √p₁ (value after price move)',
      'Fee earnings proportional to L; concentrated ranges earn more fees',
    ],
    params: [
      { symbol: 'priceLower', name: 'Price Lower', definition: 'Lower bound of liquidity range', typicalRange: '0.1 - 0.99', unit: 'Ratio' },
      { symbol: 'priceUpper', name: 'Price Upper', definition: 'Upper bound of liquidity range', typicalRange: '1.01 - 10', unit: 'Ratio' },
      { symbol: 'currentPrice', name: 'Current Price', definition: 'Current asset price', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'liquidity', name: 'Liquidity (L)', definition: 'Concentrated liquidity amount', typicalRange: '100 - 10000000', unit: 'L units' },
      { symbol: 'fee', name: 'Fee', definition: 'Swap fee tier', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Uniswap V3 Core', authors: 'Hayden Adams, Noah Zinsmeister, et al.', year: 2021, description: 'Introduced concentrated liquidity allowing LPs to provide liquidity in specific price ranges.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Concentrated Liquidity Value',
        code: `import numpy as np

def cl_value(L, p_current, p_lower, p_upper):
    if p_current < p_lower:
        token_y = L * (np.sqrt(p_upper) - np.sqrt(p_lower))
        token_x = 0
    elif p_current > p_upper:
        token_x = L * (1/np.sqrt(p_lower) - 1/np.sqrt(p_upper))
        token_y = 0
    else:
        token_x = L * (1/np.sqrt(p_current) - 1/np.sqrt(p_upper))
        token_y = L * (np.sqrt(p_current) - np.sqrt(p_lower))
    return token_x, token_y`,
      },
    ],
  },


  IMPERMANENT_LOSS: {
    modelId: 'IMPERMANENT_LOSS',
    title: 'Impermanent Loss Calculator',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'IL = 2√r / (1+r) - 1, r = P₁/P₀',
      'IL is zero at initial deposit, negative for any price change',
      'IL does not depend on liquidity amount (scale invariant)',
      'Must be offset by trading fees for LP profitability',
    ],
    params: [
      { symbol: 'initialPrice', name: 'Initial Price', definition: 'Price at deposit', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'finalPrice', name: 'Final Price', definition: 'Current price', typicalRange: '0.1 - 10000', unit: 'USD' },
      { symbol: 'poolShare', name: 'Pool Share', definition: 'Fraction of pool owned', typicalRange: '0.0001 - 0.50', unit: 'Decimal' },
      { symbol: 'volatility', name: 'Price Volatility', definition: 'Expected price volatility', typicalRange: '0.1 - 2.0', unit: 'Decimal' },
      { symbol: 'T', name: 'Time', definition: 'Time period', typicalRange: '0.01 - 5', unit: 'Years' },
    ],
    whitepapers: [
      { title: 'Uniswap V2 Whitepaper', authors: 'Hayden Adams', year: 2020, description: 'Derived the impermanent loss formula for constant product AMMs.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Impermanent Loss',
        code: `import numpy as np

def impermanent_loss(initial_price, final_price):
    r = final_price / initial_price
    il = 2 * np.sqrt(r) / (1 + r) - 1
    return il  # negative value, e.g. -0.05 = 5% loss`,
      },
    ],
  },


  PERPETUAL_FUNDING: {
    modelId: 'PERPETUAL_FUNDING',
    title: 'Perpetual Funding Rate Model',
    domain: 'DeFi & Crypto Microstructure',
    proofs: [
      'Funding = Position × MarkPrice × FundingRate',
      'LiqPrice = EntryPrice / (1 ± 1/Leverage)',
      'Funding rate: positive when mark > spot (longs pay shorts)',
      'Arbitrage: perpetual futures converge to spot via funding payments',
    ],
    params: [
      { symbol: 'spotPrice', name: 'Spot Price', definition: 'Current spot price', typicalRange: '1 - 100000', unit: 'USD' },
      { symbol: 'markPrice', name: 'Mark Price', definition: 'Perpetual mark price', typicalRange: '1 - 100000', unit: 'USD' },
      { symbol: 'fundingRate', name: 'Funding Rate', definition: 'Periodic funding rate', typicalRange: '-0.001 - 0.001', unit: 'Decimal' },
      { symbol: 'leverage', name: 'Leverage', definition: 'Position leverage', typicalRange: '1 - 100', unit: 'Multiplier' },
      { symbol: 'positionSize', name: 'Position Size', definition: 'Notional position size', typicalRange: '100 - 10000000', unit: 'USD' },
    ],
    whitepapers: [
      { title: 'Binance Perpetual Futures Whitepaper', authors: 'Binance', year: 2019, description: 'Documented the funding rate mechanism for perpetual futures contracts.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Funding Payment',
        code: `def perpetual_funding(position, mark_price, funding_rate):
    return position * mark_price * funding_rate

def liquidation_price(entry_price, leverage, side='long'):
    if side == 'long':
        return entry_price * (1 - 1/leverage)
    return entry_price * (1 + 1/leverage)`,
      },
    ],
  },
};
