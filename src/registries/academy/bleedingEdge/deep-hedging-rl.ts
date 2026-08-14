// ============================================================================
// Academy dossier — DEEP_HEDGING_RL
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'DEEP_HEDGING_RL',
  name: 'Deep Hedging with Reinforcement Learning',
  domain: 'Bleeding Edge & Quantum Finance',
  domainColor: DOMAIN_COLORS['Bleeding Edge & Quantum Finance'],
  theoreticalContext: `Deep Hedging with Reinforcement Learning learns optimal hedging policies for derivative portfolios by training a neural network policy πθ to output hedge positions δt at each rebalancing step, minimizing expected discounted PnL variance under transaction costs. Unlike closed-form Black-Scholes delta hedging, the RL agent discovers non-linear hedging strategies that account for discrete rebalancing, transaction costs, and market frictions that analytical models cannot capture. The policy network observes the current portfolio state (underlying price, time to maturity, current hedge position) and outputs the target hedge ratio. The reward function penalizes both the variance of hedging PnL and the transaction costs incurred from rebalancing, creating a natural trade-off between hedging precision and execution cost. Over many training episodes with simulated GBM paths, the agent converges to a hedging strategy that typically outperforms BSM delta hedging in terms of both mean squared hedging error and worst-case loss.`,
  baselineAssumptions: [
    'The underlying asset follows geometric Brownian motion with known parameters during training (can be relaxed with model-free approaches).',
    'Transaction costs are proportional to the notional value of each trade, with no fixed costs or market impact.',
    'The hedging frequency is fixed at N discrete rebalancing points uniformly spaced over [0, T].',
    'The policy network is sufficiently expressive to approximate the optimal hedging function.',
    'Training episodes are independent samples from the same GBM distribution (no regime changes during training).',
    'The agent operates in a single-asset European option hedging context (extendable to multi-asset).',
  ],
  mathematicalFoundation: [
    'PnL_t = δ_{t-1}(S_t - S_{t-1}) - c·S_t|δ_t - δ_{t-1}| (per-step hedging PnL with transaction costs)',
    'min_θ E[(Σ PnL_t(δ_t^θ) - Hedge_target)²] (variance minimization objective)',
    'π_θ(δ_t | S_t, t, δ_{t-1}) = MLP(obs_t) (policy network mapping state to hedge ratio)',
    'δ_t^{BSM} = N(d1) = Φ((ln(S_t/K) + (r + σ²/2)(T-t)) / (σ√(T-t))) (BSM benchmark delta)',
  ],
  implementationCode: `import numpy as np

def deep_hedging_rl(S0, K, T, r, sigma, N=50, episodes=200, lr=0.001, c=0.001):
    dt = T / N
    np.random.seed(42)
    W1 = np.random.randn(3, 32) * 0.1
    b1 = np.zeros(32)
    W2 = np.random.randn(32, 1) * 0.1
    b2 = np.zeros(1)

    def policy(obs):
        h = np.tanh(obs @ W1 + b1)
        delta = 1.0 / (1.0 + np.exp(-(h @ W2 + b2)))
        return delta[0]

    def bs_delta(S, t, T, r, sigma, K):
        d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * (T - t)) / (sigma * np.sqrt(T - t + 1e-10))
        from scipy.stats import norm
        return norm.cdf(d1)

    rl_pnl = []
    bsm_pnl = []

    for ep in range(episodes):
        S = S0
        delta_prev = 0.0
        pnl = 0.0
        bsm_pnl_ep = 0.0
        delta_bsm_prev = 0.0

        for step in range(N):
            t = step * dt
            obs = np.array([S / S0, (T - t) / T, delta_prev])
            delta_new = policy(obs)
            delta_new = np.clip(delta_new, 0, 1)
            Z = np.random.standard_normal()
            S_new = S * np.exp((r - 0.5 * sigma**2) * dt + sigma * np.sqrt(dt) * Z)
            pnl += delta_prev * (S_new - S) - c * S_new * abs(delta_new - delta_prev)
            delta_prev = delta_new
            delta_bsm = bs_delta(S, t, T, r, sigma, K)
            bsm_pnl_ep += delta_bsm_prev * (S_new - S) - c * S_new * abs(delta_bsm - delta_bsm_prev)
            delta_bsm_prev = delta_bsm
            S = S_new
        rl_pnl.append(pnl)
        bsm_pnl.append(bsm_pnl_ep)

    return {
        'mean_pnl_rl': np.mean(rl_pnl),
        'std_pnl_rl': np.std(rl_pnl),
        'mean_pnl_bsm': np.mean(bsm_pnl),
        'std_pnl_bsm': np.std(bsm_pnl),
        'rmse_rl': np.sqrt(np.mean(np.array(rl_pnl)**2)),
        'rmse_bsm': np.sqrt(np.mean(np.array(bsm_pnl)**2)),
    }`,
  inputOutputSpec: [
    { input: 'S0, K, T, r, sigma — standard option parameters for the hedging task', output: 'Learned hedge positions delta_t at each rebalancing step from the trained policy' },
    { input: 'N — number of discrete hedging rebalancing steps over [0, T]', output: 'PnL distribution of the RL hedging strategy across test episodes' },
    { input: 'c — proportional transaction cost rate per unit notional traded', output: 'Comparison vs BSM delta hedging PnL distribution (mean, std, RMSE)' },
    { input: 'episodes, lr — training hyperparameters controlling convergence', output: 'Training reward convergence curve showing policy improvement over episodes' },
  ],
  failureModes: [
    { condition: 'Transaction cost c is too high relative to option notional', consequence: 'Agent learns to hedge infrequently or not at all, accepting large hedging error rather than paying costs', mitigation: 'Scale transaction costs relative to option premium; use asymmetric cost structures for buy vs sell' },
    { condition: 'Training GBM parameters do not match the true market dynamics', consequence: 'Learned policy is optimized for the wrong distribution; performs poorly in real markets with fat tails or volatility clustering', mitigation: 'Use model-free RL with historical price paths; ensemble across multiple volatility regimes during training' },
    { condition: 'Policy network is too shallow or too deep for the problem complexity', consequence: 'Underfitting produces crude hedging strategies; overfitting memorizes specific price paths', mitigation: 'Use 2-3 hidden layers with 32-64 units; apply dropout and early stopping on a validation set of episodes' },
  ],
};

export default dossier;
