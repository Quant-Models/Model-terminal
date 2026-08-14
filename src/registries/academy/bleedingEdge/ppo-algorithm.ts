// ============================================================================
// Academy dossier — PPO_ALGORITHM
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'PPO_ALGORITHM',
  name: 'Proximal Policy Optimization',
  domain: 'Bleeding Edge & Quantum Finance',
  domainColor: DOMAIN_COLORS['Bleeding Edge & Quantum Finance'],
  theoreticalContext: `Proximal Policy Optimization (PPO), introduced by Schulman et al. (2017) at OpenAI, is a policy gradient method that achieves stable and sample-efficient training by constraining each policy update to stay close to the previous policy via a clipped surrogate objective. The clipped probability ratio r_t(θ) = π_θ(a_t|s_t) / π_{θ_old}(a_t|s_t) is bounded within [1-ε, 1+ε], preventing destructively large policy updates that cause catastrophic performance collapse. PPO computes Generalized Advantage Estimation (GAE) to reduce variance in the advantage function while maintaining low bias, and alternates between collecting trajectories from the current policy and performing multiple epochs of mini-batch SGD on the clipped objective. In financial applications, PPO trains trading agents that learn portfolio allocation, execution, and hedging policies directly from market data, with the clipped objective ensuring stable learning even in the non-stationary environment of financial markets.`,
  baselineAssumptions: [
    'The trading environment provides a state space (portfolio state, market features) and action space (trade sizes, allocation weights).',
    'Rewards are computed at each time step from portfolio returns, transaction costs, and risk penalties.',
    'The policy is parameterized as a neural network mapping states to a probability distribution over actions.',
    'The clip parameter ε in [0.1, 0.3] provides sufficient constraint to prevent destructive updates.',
    'Generalized Advantage Estimation with lambda=0.95 provides low-variance advantage estimates.',
    'The environment is episodic with a fixed time horizon (e.g., one trading month per episode).',
  ],
  mathematicalFoundation: [
    'L^{CLIP}(θ) = E_t[min(r_t(θ)Â_t, clip(r_t(θ), 1-ε, 1+ε)Â_t)] (clipped surrogate objective)',
    'r_t(θ) = π_θ(a_t|s_t) / π_{θ_old}(a_t|s_t) (probability ratio)',
    'Â_t = Σ (γλ)^l δ_{t+l}, δ_t = r_t + γV(s_{t+1}) - V(s_t) (GAE advantage estimate)',
    'L^{VF} = E_t[(V_θ(s_t) - V_t^{target})²] (value function loss)',
    'L^{total} = L^{CLIP} - c₁L^{VF} + c₂H[π_θ](·|s_t) (total loss with entropy bonus)',
  ],
  implementationCode: `import numpy as np

class PPOAgent:
    def __init__(self, state_dim=4, action_dim=3, lr=3e-4, gamma=0.99, epsilon=0.2):
        self.gamma = gamma
        self.epsilon = epsilon
        self.state_dim = state_dim
        self.action_dim = action_dim
        scale1 = np.sqrt(2.0 / state_dim)
        self.W1 = np.random.randn(state_dim, 64) * scale1
        self.b1 = np.zeros(64)
        self.W_policy = np.random.randn(64, action_dim) * 0.01
        self.b_policy = np.zeros(action_dim)
        self.W_value = np.random.randn(64, 1) * 0.01
        self.b_value = np.zeros(1)
        self.lr = lr

    def softmax(self, x):
        e = np.exp(x - np.max(x, axis=-1, keepdims=True))
        return e / np.sum(e, axis=-1, keepdims=True)

    def forward(self, state):
        h = np.tanh(state @ self.W1 + self.b1)
        logits = h @ self.W_policy + self.b_policy
        probs = self.softmax(logits)
        value = (h @ self.W_value + self.b_value).flatten()
        return probs, value

    def select_action(self, state):
        probs, value = self.forward(state)
        action = np.random.choice(self.action_dim, p=probs.flatten())
        return action, probs.flatten()[action], value[0]

    def compute_gae(self, rewards, values, dones, lam=0.95):
        T = len(rewards)
        advantages = np.zeros(T)
        last_gae = 0
        for t in reversed(range(T)):
            next_val = values[t + 1] if t + 1 < len(values) else 0
            delta = rewards[t] + self.gamma * next_val * (1 - dones[t]) - values[t]
            advantages[t] = last_gae = delta + self.gamma * lam * (1 - dones[t]) * last_gae
        returns = advantages + np.array(values[:T])
        return advantages, returns

    def clipped_objective(self, old_log_probs, advantages, new_log_probs):
        ratio = np.exp(new_log_probs - old_log_probs)
        clipped = np.clip(ratio, 1 - self.epsilon, 1 + self.epsilon)
        policy_loss = -np.mean(np.minimum(ratio * advantages, clipped * advantages))
        return policy_loss

def run_ppo_trading(episodes=200, trading_days=30):
    agent = PPOAgent(state_dim=4, action_dim=3)
    episode_rewards = []
    for ep in range(episodes):
        state = np.random.randn(4)
        total_reward = 0
        for t in range(trading_days):
            action, prob, value = agent.select_action(state.reshape(1, -1))
            reward = np.random.randn() * 0.01
            total_reward += reward
            state = np.random.randn(4)
        episode_rewards.append(total_reward)
    return np.array(episode_rewards)`,
  inputOutputSpec: [
    { input: 'State vector: [portfolio_value, position, market_return, volatility] at each time step', output: 'Action: portfolio allocation (buy/sell/hold) as a probability distribution over discrete actions' },
    { input: 'Episode reward signal from portfolio PnL minus transaction costs and risk penalties', output: 'Trained policy network weights mapping states to action probabilities' },
    { input: 'Hyperparameters: epsilon (clip range), gamma (discount), GAE lambda, learning rate', output: 'Training convergence curve of episodic rewards and policy entropy over training' },
    { input: 'Batch of trajectories collected from the current policy for offline policy update', output: 'Clipped surrogate loss, value function loss, and entropy bonus components' },
  ],
  failureModes: [
    { condition: 'Clip epsilon too large (> 0.3)', consequence: 'Policy updates are too aggressive, leading to catastrophic forgetting and unstable training', mitigation: 'Use epsilon = 0.1-0.2; monitor KL divergence between old and new policies as an early warning' },
    { condition: 'Advantage estimates have high variance due to short episodes', consequence: 'Policy gradient has high variance; training oscillates without converging to a good policy', mitigation: 'Use GAE with lambda=0.95; increase episode length; apply advantage normalization (subtract mean, divide by std)' },
    { condition: 'Non-stationary market environment violates the stationarity assumption', consequence: 'Policy trained on one regime fails to generalize to others; reward curve shows regime-dependent performance', mitigation: 'Train across multiple market regimes; use domain randomization for environment parameters; retrain periodically' },
    { condition: 'Entropy bonus coefficient too high, preventing policy convergence', consequence: 'Agent continues to explore randomly and never converges to a deterministic policy', mitigation: 'Use entropy coefficient of 0.01-0.05; apply entropy annealing to reduce the bonus over training' },
  ],
};

export default dossier;
