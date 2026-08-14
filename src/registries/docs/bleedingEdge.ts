// ============================================================================
// bleedingEdge — Model documentation registry (domain slice)
// ============================================================================
import type { ModelDoc } from './index';

export const BLEEDING_EDGE_DOCS: Record<string, ModelDoc> = {


  DEEP_HEDGING_RL: {
    modelId: 'DEEP_HEDGING_RL',
    title: 'Deep Hedging with Reinforcement Learning',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'min_θ E[Σ β^t PnL_t(δ_θ)]',
      'π_θ(s_t) = δ_t (policy network outputs hedge ratios)',
      'State: current position, moneyness, volatility, time',
      'Reward: PnL minus transaction costs at each step',
    ],
    params: [
      { symbol: 'S0', name: 'Spot Price', definition: 'Current underlying price', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'K', name: 'Strike Price', definition: 'Option strike', typicalRange: '10 - 200000', unit: 'USD' },
      { symbol: 'T', name: 'Time to Expiry', definition: 'Annualized time to expiration', typicalRange: '0.01 - 2', unit: 'Years' },
      { symbol: 'r', name: 'Risk-Free Rate', definition: 'Risk-free rate', typicalRange: '0 - 0.15', unit: 'Decimal' },
      { symbol: 'sigma', name: 'Volatility', definition: 'Asset volatility', typicalRange: '0.05 - 1.0', unit: 'Decimal' },
      { symbol: 'nSteps', name: 'Hedging Steps', definition: 'Number of rebalancing steps', typicalRange: '10 - 100', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
      { symbol: 'transactionCost', name: 'Transaction Cost', definition: 'Proportional trading cost', typicalRange: '0.0001 - 0.01', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Deep Hedging', authors: 'S. Buehler, L. Gonon, J. Teichmann, B. Wood', year: 2019, description: 'Used deep learning to learn optimal hedging strategies from simulated data.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'Deep Hedging Agent',
        code: `import torch.nn as nn

class HedgingAgent(nn.Module):
    def __init__(self, state_dim=4, hidden=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(state_dim, hidden), nn.ReLU(),
            nn.Linear(hidden, hidden), nn.ReLU(),
            nn.Linear(hidden, 1)  # hedge ratio
        )
    def forward(self, state):
        return self.net(state)`,
      },
    ],
  },


  PPO_ALGORITHM: {
    modelId: 'PPO_ALGORITHM',
    title: 'Proximal Policy Optimization',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'L^CLIP(θ) = E_t[min(r_t(θ)Â_t, clip(r_t(θ), 1-ε, 1+ε)Â_t)]',
      'r_t(θ) = π_θ(a_t|s_t) / π_θ_old(a_t|s_t) (importance ratio)',
      'Clip prevents too-large policy updates for stability',
      'Â_t = generalized advantage estimation (GAE)',
    ],
    params: [
      { symbol: 'nDays', name: 'Episode Length', definition: 'Number of steps per episode', typicalRange: '10 - 252', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Total training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.001', unit: 'Decimal' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Discount factor', typicalRange: '0.9 - 0.999', unit: 'Decimal' },
      { symbol: 'clipEpsilon', name: 'Clip Epsilon', definition: 'PPO clipping parameter', typicalRange: '0.1 - 0.3', unit: 'Decimal' },
      { symbol: 'nEpochs', name: 'Epochs', definition: 'Mini-batch epochs per update', typicalRange: '3 - 20', unit: 'Integer' },
    ],
    whitepapers: [
      { title: 'Proximal Policy Optimization Algorithms', authors: 'J. Schulman, F. Wolski, P. Dhariwal, A. Radford, O. Klimov', year: 2017, description: 'Introduced PPO for stable and efficient policy gradient optimization.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'PPO Clipped Loss',
        code: `import torch

def ppo_clip_loss(ratio, advantages, clip_eps=0.2):
    clipped = torch.clamp(ratio, 1 - clip_eps, 1 + clip_eps)
    loss1 = ratio * advantages
    loss2 = clipped * advantages
    return -torch.min(loss1, loss2).mean()`,
      },
    ],
  },


  DQN_AGENT: {
    modelId: 'DQN_AGENT',
    title: 'Deep Q-Network Agent',
    domain: 'Bleeding Edge & Quantum Finance',
    proofs: [
      'Q*(s,a) = E[r + γ·max_a\' Q*(s\',a\') | s,a]',
      'Loss = E[(r + γ·max Q_target(s\',a\') - Q(s,a))²]',
      'Target network updated periodically for stability',
      'ε-greedy exploration: with prob ε, take random action',
    ],
    params: [
      { symbol: 'nDays', name: 'Episode Length', definition: 'Number of steps per episode', typicalRange: '10 - 252', unit: 'Integer' },
      { symbol: 'episodes', name: 'Episodes', definition: 'Total training episodes', typicalRange: '50 - 1000', unit: 'Integer' },
      { symbol: 'lr', name: 'Learning Rate', definition: 'Optimizer learning rate', typicalRange: '0.0001 - 0.005', unit: 'Decimal' },
      { symbol: 'gamma', name: 'Gamma', definition: 'Discount factor', typicalRange: '0.9 - 0.999', unit: 'Decimal' },
      { symbol: 'epsilon', name: 'Epsilon', definition: 'Initial exploration rate', typicalRange: '0.5 - 1.0', unit: 'Decimal' },
      { symbol: 'epsilonMin', name: 'Epsilon Min', definition: 'Minimum exploration rate', typicalRange: '0.01 - 0.1', unit: 'Decimal' },
      { symbol: 'epsilonDecay', name: 'Epsilon Decay', definition: 'Exploration decay per episode', typicalRange: '0.99 - 0.999', unit: 'Decimal' },
    ],
    whitepapers: [
      { title: 'Playing Atari with Deep Reinforcement Learning', authors: 'V. Mnih et al.', year: 2015, description: 'Introduced DQN combining Q-learning with deep neural networks and experience replay.' },
    ],
    codeSnippets: [
      {
        lang: 'python',
        label: 'DQN Agent',
        code: `import torch.nn as nn

class DQNAgent(nn.Module):
    def __init__(self, state_dim, n_actions, hidden=64):
        super().__init__()
        self.q_net = nn.Sequential(
            nn.Linear(state_dim, hidden), nn.ReLU(),
            nn.Linear(hidden, hidden), nn.ReLU(),
            nn.Linear(hidden, n_actions)
        )
    def forward(self, state):
        return self.q_net(state)
    def act(self, state, epsilon=0.1):
        import random
        if random.random() < epsilon:
            return random.randint(0, self.q_net[-1].out_features - 1)
        with __import__('torch').no_grad():
            return self(state).argmax().item()`,
      },
    ],
  },
};
