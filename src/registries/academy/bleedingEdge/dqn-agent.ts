// ============================================================================
// Academy dossier — DQN_AGENT
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'DQN_AGENT',
  name: 'Deep Q-Network Agent',
  domain: 'Bleeding Edge & Quantum Finance',
  domainColor: DOMAIN_COLORS['Bleeding Edge & Quantum Finance'],
  theoreticalContext: `The Deep Q-Network (DQN), introduced by Mnih et al. (2015) at DeepMind, approximates the optimal action-value function Q*(s,a) using a neural network and trains it by minimizing the mean squared Bellman error. Two key innovations enable stable deep RL: experience replay, where past transitions (s, a, r, s') are stored in a buffer D and sampled randomly to break temporal correlations, and a target network Q⁻ that is periodically updated from the online network to provide stable bootstrapping targets. The ε-greedy exploration strategy starts with high exploration (random actions with probability ε) and decays toward pure exploitation. In financial trading, DQN learns discrete trading actions (buy, sell, hold) from market state observations, with the Q-function capturing the expected cumulative reward of each action in each market condition. The discrete action space of DQN is natural for tactical trading where the agent decides between a finite set of position changes.`,
  baselineAssumptions: [
    'The state space is a finite-dimensional vector of market features (prices, returns, technical indicators, portfolio position).',
    'The action space is discrete and finite: e.g., {buy, sell, hold} or {increase position by k, decrease by k, hold}.',
    'The environment Markov property holds: the current state contains all information needed for optimal decision-making.',
    'Experience replay buffer size is sufficient (10,000+ transitions) to decorrelate sequential observations.',
    'The target network is updated every C steps (e.g., C=1000) to maintain training stability.',
    'The reward function is based on portfolio returns (or risk-adjusted returns) at each time step.',
  ],
  mathematicalFoundation: [
    'Q*(s,a) = E[r + γ max_a\' Q*(s\', a\') | s, a] (Bellman optimality equation)',
    'L(θ) = E_{(s,a,r,s\')~D}[(r + γ max_a\' Q⁻(s\', a\'; θ⁻) - Q(s,a; θ))²] (MSE loss)',
    'π(s) = { random action with probability ε; argmax_a Q(s,a; θ) otherwise } (epsilon-greedy policy)',
    'ε_t = max(ε_min, ε₀ · decay^t) (exploration schedule)',
  ],
  implementationCode: `import numpy as np
from collections import deque
import random

class DQNAgent:
    def __init__(self, state_dim=5, action_dim=3, lr=0.001, gamma=0.99,
                 epsilon=1.0, epsilon_min=0.01, epsilon_decay=0.995,
                 buffer_size=10000, batch_size=32, target_update=100):
        self.state_dim = state_dim
        self.action_dim = action_dim
        self.gamma = gamma
        self.epsilon = epsilon
        self.epsilon_min = epsilon_min
        self.epsilon_decay = epsilon_decay
        self.batch_size = batch_size
        self.target_update = target_update
        self.buffer = deque(maxlen=buffer_size)
        self.steps = 0
        self.W1 = np.random.randn(state_dim, 64) * np.sqrt(2.0/state_dim)
        self.b1 = np.zeros(64)
        self.W2 = np.random.randn(64, 64) * np.sqrt(2.0/64)
        self.b2 = np.zeros(64)
        self.W3 = np.random.randn(64, action_dim) * 0.01
        self.b3 = np.zeros(action_dim)
        self.lr = lr
        self.tW1, self.tb1 = self.W1.copy(), self.b1.copy()
        self.tW2, self.tb2 = self.W2.copy(), self.b2.copy()
        self.tW3, self.tb3 = self.W3.copy(), self.b3.copy()

    def q_values(self, state, W1=None, b1=None, W2=None, b2=None, W3=None, b3=None):
        W1 = W1 or self.W1; b1 = b1 or self.b1
        W2 = W2 or self.W2; b2 = b2 or self.b2
        W3 = W3 or self.W3; b3 = b3 or self.b3
        h1 = np.maximum(0, state @ W1 + b1)
        h2 = np.maximum(0, h1 @ W2 + b2)
        return h2 @ W3 + b3

    def select_action(self, state):
        if np.random.random() < self.epsilon:
            return np.random.randint(self.action_dim)
        q = self.q_values(state.reshape(1, -1))
        return np.argmax(q)

    def store(self, state, action, reward, next_state, done):
        self.buffer.append((state, action, reward, next_state, done))

    def train_step(self):
        if len(self.buffer) < self.batch_size:
            return 0.0
        batch = random.sample(self.buffer, self.batch_size)
        states, actions, rewards, next_states, dones = zip(*batch)
        states = np.array(states)
        actions = np.array(actions)
        rewards = np.array(rewards)
        next_states = np.array(next_states)
        dones = np.array(dones, dtype=float)
        q_all = self.q_values(states)
        q_taken = q_all[np.arange(self.batch_size), actions]
        q_next = self.q_values(next_states, self.tW1, self.tb1, self.tW2, self.tb2, self.tW3, self.tb3)
        q_target = rewards + self.gamma * np.max(q_next, axis=1) * (1 - dones)
        error = q_taken - q_target
        h1 = np.maximum(0, states @ self.W1 + self.b1)
        h2 = np.maximum(0, h1 @ self.W2 + self.b2)
        dL_dW3 = h2.T @ error.reshape(-1, 1) / self.batch_size
        dL_db3 = np.array([error.mean()])
        dh2 = error.reshape(-1, 1) @ self.W3.T
        dh2[h2 <= 0] = 0
        dL_dW2 = h1.T @ dh2 / self.batch_size
        dL_db2 = dh2.mean(axis=0)
        dh1 = dh2 @ self.W2.T
        dh1[h1 <= 0] = 0
        dL_dW1 = states.T @ dh1 / self.batch_size
        dL_db1 = dh1.mean(axis=0)
        self.W1 -= self.lr * dL_dW1
        self.b1 -= self.lr * dL_db1
        self.W2 -= self.lr * dL_dW2
        self.b2 -= self.lr * dL_db2
        self.W3 -= self.lr * dL_dW3
        self.b3 -= self.lr * dL_db3
        self.steps += 1
        if self.steps % self.target_update == 0:
            self.tW1, self.tb1 = self.W1.copy(), self.b1.copy()
            self.tW2, self.tb2 = self.W2.copy(), self.b2.copy()
            self.tW3, self.tb3 = self.W3.copy(), self.b3.copy()
        self.epsilon = max(self.epsilon_min, self.epsilon * self.epsilon_decay)
        return np.mean(error**2)

def run_dqn_trading(episodes=200, trading_days=30):
    agent = DQNAgent(state_dim=5, action_dim=3)
    episode_rewards = []
    for ep in range(episodes):
        state = np.random.randn(5)
        total_reward = 0
        for t in range(trading_days):
            action = agent.select_action(state)
            reward = np.random.randn() * 0.01
            next_state = np.random.randn(5)
            done = (t == trading_days - 1)
            agent.store(state, action, reward, next_state, done)
            agent.train_step()
            total_reward += reward
            state = next_state
        episode_rewards.append(total_reward)
    return np.array(episode_rewards)`,
  inputOutputSpec: [
    { input: 'State vector: [price_return_1d, return_5d, volatility, position, cash_ratio] market features', output: 'Q-values: expected cumulative reward for each discrete trading action (buy/sell/hold)' },
    { input: 'Replay buffer of past transitions (s, a, r, s\', done) for decorrelated mini-batch sampling', output: 'Trained Q-network weights that approximate the optimal action-value function' },
    { input: 'Epsilon schedule: initial exploration rate, decay factor, and minimum floor', output: 'Episodic reward convergence showing the agent improving its trading strategy over training' },
    { input: 'Target network update frequency C for stable bootstrapping', output: 'Action frequency histogram showing the learned policy preference distribution' },
  ],
  failureModes: [
    { condition: 'Experience replay buffer is too small (< 1000 transitions)', consequence: 'Mini-batches are highly correlated; Q-value estimates are biased and training is unstable', mitigation: 'Use buffer size of at least 10,000; collect at least one full episode before starting training' },
    { condition: 'Target network update frequency too high (C < 100)', consequence: 'Target Q-values change too rapidly, causing Q-network to chase a moving target and diverge', mitigation: 'Update target network every 1000-5000 steps; use soft target updates: theta_target = tau*theta + (1-tau)*theta_target' },
    { condition: 'Epsilon decay too slow, remaining high for too long', consequence: 'Agent takes too many random actions, wasting training data and slowing convergence', mitigation: 'Decay epsilon by 0.995-0.999 per episode; reach epsilon_min within first 20% of training' },
    { condition: 'Q-value overestimation due to max operator in Bellman target', consequence: 'Agent overvalues certain actions, leading to suboptimal policy with systematic bias', mitigation: 'Apply Double DQN: use online network to select action, target network to evaluate it; or use Dueling DQN architecture' },
  ],
};

export default dossier;
