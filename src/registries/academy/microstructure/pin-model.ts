// ============================================================================
// Academy dossier — PIN_MODEL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'PIN_MODEL',
  name: 'Probability of Informed Trading (PIN)',
  domain: 'Market Microstructure & Execution',
  domainColor: DOMAIN_COLORS['Market Microstructure & Execution'],
  theoreticalContext: `The Probability of Informed Trading (PIN) estimates the fraction of trades originating from informed participants using the Easley-Kiefer-O'Hara-Paperman (EKOP) structural model of order arrival. The model posits that each trading day begins with nature selecting an information state — good news (informed buying), bad news (informed selling), or no news — after which informed and uninformed orders arrive according to independent Poisson processes. The maximum likelihood estimator jointly estimates the probability of an information event (alpha), the informed order arrival rate (mu), and the uninformed order arrival rate (epsilon), from which PIN is computed as alpha*mu / (alpha*mu + 2*epsilon). The EKOP likelihood function captures the mixture of Poisson processes generating the observed daily buy and sell counts, providing a theoretically grounded structural decomposition of order flow toxicity. PIN has become the industry standard metric for measuring adverse selection risk and information asymmetry in equity markets.`,
  baselineAssumptions: [
    'Each trading day starts with an independent information event (good, bad, or no news)',
    'Informed and uninformed orders arrive according to independent Poisson processes',
    'The probability of a news event (alpha) is constant across the sample period',
    'Informed traders always trade in the direction consistent with their private information',
    'Buy and sell counts are sufficient statistics for the latent information state'
  ],
  mathematicalFoundation: [
    'EKOP likelihood: L(B,S) = (1-alpha)*e^{-2eps}*eps^{B+S}/(B!*S!) + alpha*e^{-(mu+2eps)}*(eps^B*(mu+eps)^S + (mu+eps)^B*eps^S)/(B!*S!)',
    'PIN = alpha*mu / (alpha*mu + 2*epsilon) — probability that a random trade is informed',
    'MLE estimation: theta_hat = argmax L_total = prod_d L(B_d, S_d | theta)',
    'Bootstrap SE: resample D days with replacement, re-estimate PIN, compute std dev of estimates'
  ],
  implementationCode: `import numpy as np
from dataclasses import dataclass

@dataclass
class PINParams:
    days: int = 252
    simulations: int = 1000
    alpha: float = 0.05
    mu: float = 1000.0
    epsilon: float = 500.0
    signal_direction: float = 0.5

def compute_pin(params: PINParams):
    np.random.seed(42)
    
    pin_true = params.alpha * params.mu / (params.alpha * params.mu + 2 * params.epsilon)
    
    daily_buys, daily_sells = [], []
    for d in range(params.days):
        news = np.random.random() < params.alpha
        if news:
            good = np.random.random() < params.signal_direction
            if good:
                buys = np.random.poisson(params.mu + params.epsilon)
                sells = np.random.poisson(params.epsilon)
            else:
                buys = np.random.poisson(params.epsilon)
                sells = np.random.poisson(params.mu + params.epsilon)
        else:
            buys = np.random.poisson(params.epsilon)
            sells = np.random.poisson(params.epsilon)
        daily_buys.append(buys)
        daily_sells.append(sells)
    
    daily_buys = np.array(daily_buys)
    daily_sells = np.array(daily_sells)
    
    # Bootstrap PIN estimate
    pin_bootstrap = []
    for _ in range(min(params.simulations, 500)):
        idx = np.random.choice(params.days, params.days, replace=True)
        b_sample, s_sample = daily_buys[idx], daily_sells[idx]
        b_bar, s_bar = np.mean(b_sample), np.mean(s_sample)
        mu_hat = max(b_bar + s_bar - 2 * params.epsilon, 1)
        pin_est = params.alpha * mu_hat / (params.alpha * mu_hat + 2 * params.epsilon)
        pin_bootstrap.append(np.clip(pin_est, 0, 1))
    
    pin_bootstrap = np.array(pin_bootstrap)
    pin_std = np.std(pin_bootstrap)
    ci_lower = np.percentile(pin_bootstrap, 2.5)
    ci_upper = np.percentile(pin_bootstrap, 97.5)
    
    order_imbalance = np.mean(daily_buys - daily_sells)
    
    return {
        'pin_true': pin_true,
        'pin_std': pin_std,
        'ci_lower': ci_lower,
        'ci_upper': ci_upper,
        'mean_buys': np.mean(daily_buys),
        'mean_sells': np.mean(daily_sells),
        'order_imbalance': order_imbalance,
        'daily_buys': daily_buys.tolist(),
        'daily_sells': daily_sells.tolist(),
        'pin_bootstrap': pin_bootstrap.tolist()
    }`,
  inputOutputSpec: [
    { input: 'Information event probability alpha (news arrival rate)', output: 'PIN estimate (probability of informed trading)' },
    { input: 'Informed order rate mu (arrival intensity of informed traders)', output: 'PIN standard error via bootstrap resampling' },
    { input: 'Uninformed order rate epsilon (noise trader arrival rate)', output: '95% confidence interval for PIN estimate' },
    { input: 'Number of days D and Monte Carlo replications N', output: 'Mean daily buy/sell counts and order imbalance statistics' },
    { input: 'Signal direction delta (probability of good vs bad news)', output: 'Daily buy-sell distribution and convergence trace of PIN as D increases' },
  ],
  failureModes: [
    { condition: 'Non-stationary alpha (information events cluster during earnings)', consequence: 'Constant-alpha assumption violated; PIN estimate is biased downward during high-activity periods', mitigation: 'Estimate PIN using rolling 60-day windows; report time-varying PIN trajectory alongside static estimate' },
    { condition: 'Very low trade counts (penny stocks, <50 trades/day)', consequence: 'Poisson assumption breaks down; MLE becomes unstable with high variance', mitigation: 'Apply Bayesian shrinkage estimator toward cross-sectional mean; flag low-count days with reliability warnings' },
    { condition: 'Trade classification error (tick rule misclassifies 15-20% of trades)', consequence: 'Buy/sell counts are noisy, biasing PIN estimates toward 0.5', mitigation: 'Use Lee-Ready algorithm with 5-tick quote rule; validate against NASDAQ ITCH data when available; report classification confidence' },
  ],
};

export default dossier;
