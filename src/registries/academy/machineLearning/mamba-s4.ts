// ============================================================================
// Academy dossier — MAMBA_S4
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'MAMBA_S4',
  name: 'Mamba / Structured State Space Models for Sequential Data',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Structured State Space Models (S4) and their efficient variant Mamba represent a paradigm shift in sequence modeling, offering linear-time inference and training relative to the quadratic complexity of Transformers. The foundation rests on continuous-time state space models (SSM) parameterized by matrices (A, B, C, D) that describe a linear dynamical system: h'(t) = Ah(t) + Bx(t), y(t) = Ch(t) + Dx(t), discretized via the zero-order hold (ZOH) method for efficient computation. S4 initializes the A matrix using the HiPPO (High-order Polynomial Projection Operators) framework, which provably optimal for compressing continuous signals into recurrent state representations, enabling the model to capture extremely long-range dependencies. Mamba introduces input-dependent (selective) state space models where the B, C, and Δ (discretization step) parameters are functions of the input, enabling content-aware reasoning similar to attention mechanisms while maintaining O(n) complexity. The hardware-aware parallel scan algorithm achieves efficient GPU utilization for training. In quantitative finance, Mamba models are compelling for processing ultra-long financial time series (years of tick data), multi-resolution market microstructure analysis, and real-time inference on streaming order flow where the linear complexity enables deployment at sub-millisecond latencies impossible for Transformer-based models.`,
  baselineAssumptions: [
    'Financial time series can be modeled as outputs of a linear dynamical system with memory encoded in a hidden state vector.',
    'Long-range temporal dependencies (spanning thousands of steps) are present and must be captured efficiently.',
    'Linear-time complexity is necessary for processing very long sequences where quadratic Transformer cost is prohibitive.',
    'The sequential structure of financial data has an inherent state-space representation that the model can learn.',
    'Selective gating (input-dependent parameters) provides sufficient non-linearity to model complex financial dynamics.',
  ],
  mathematicalFoundation: [
    'Continuous SSM: h\'(t) = Ah(t) + Bx(t), y(t) = Ch(t) + Dx(t), where A in R^{NxN}, B in R^{Nx1}, C in R^{1xN}',
    'ZOH discretization: Ā = exp(ΔA), B̄ = (ΔA)^{-1}(exp(ΔA) - I)ΔB, where Δ is the discretization step size',
    'Selective SSM (Mamba): B_t = S_B(x_t), C_t = S_C(x_t), Δ_t = softplus(S_Δ(x_t)), enabling input-dependent dynamics',
    'HiPPO initialization: A_{nk} = -(2n+1)^{1/2}(2k+1)^{1/2} · I(n≥k), provably optimal for online polynomial approximation of inputs',
  ],
  implementationCode: `
import numpy as np
from scipy.linalg import expm

class SelectiveSSMCell:
    def __init__(self, d_model, d_state=16, dt_rank=None):
        self.d_model = d_model
        self.d_state = d_state
        self.dt_rank = dt_rank or max(1, d_model // 16)
        self.A = self._init_hippo_A()
        self.B_proj = np.random.randn(d_state, d_model) * 0.01
        self.C_proj = np.random.randn(d_model, d_state) * 0.01
        self.dt_proj = np.random.randn(self.dt_rank, d_model) * 0.01
        self.D = np.ones(d_model)
        self.x_proj = np.random.randn(2 * self.dt_rank + d_state, d_model) * 0.01

    def _init_hippo_A(self):
        A = np.zeros((self.d_state, self.d_state))
        for n in range(self.d_state):
            for k in range(n + 1):
                A[n, k] = -np.sqrt(2*n+1) * np.sqrt(2*k+1) if n >= k else 0
        return A

    def discretize(self, dt):
        dA = expm(dt * self.A)
        dB = np.linalg.solve(dt * self.A, dA - np.eye(self.d_state)) @ (dt * self.B)
        return dA, dB

    def selective_scan(self, x_seq):
        batch_size, seq_len, d_model = x_seq.shape
        h = np.zeros((batch_size, self.d_state))
        outputs = []
        for t in range(seq_len):
            x_t = x_seq[:, t, :]
            zxB = self.x_proj @ x_t.T
            dt = np.softplus(self.dt_proj @ x_t.T).T
            B_t = self.B_proj @ x_t.T
            C_t = self.C_proj @ x_t.T
            dA, dB = self.discretize(dt[0])
            h = dA @ h + dB * x_t[0].reshape(-1, 1)
            y_t = C_t.T @ h + self.D * x_t
            outputs.append(y_t)
        return np.array(outputs).transpose(1, 0, 2), h

class MambaBlock:
    def __init__(self, d_model, d_state=16, expand=2):
        self.d_inner = d_model * expand
        self.norm = lambda x: (x - x.mean(axis=-1, keepdims=True)) / (x.std(axis=-1, keepdims=True) + 1e-5)
        self.in_proj = np.random.randn(2 * self.d_inner, d_model) * np.sqrt(2.0 / d_model)
        self.conv1d = np.ones((self.d_inner, 1)) / 1.0
        self.ssm = SelectiveSSMCell(self.d_inner, d_state)
        self.out_proj = np.random.randn(d_model, self.d_inner) * np.sqrt(2.0 / self.d_inner)

    def forward(self, x):
        x_normed = self.norm(x)
        xz = np.einsum('bd,dn->bn', x_normed, self.in_proj.T)
        x_inner, z = np.split(xz, 2, axis=-1)
        x_inner = np.cumsum(x_inner, axis=0)
        x_ssm, _ = self.ssm.selective_scan(x_inner.reshape(1, -1, self.d_inner))
        x_ssm = x_ssm.reshape(-1, self.d_inner)
        x_out = x_ssm * (1 / (1 + np.exp(-z)))
        output = np.einsum('bd,dn->bn', x_out, self.out_proj.T)
        return output + x

class MambaModel:
    def __init__(self, d_model, n_layers=4, d_state=16, n_classes=3):
        self.layers = [MambaBlock(d_model, d_state) for _ in range(n_layers)]
        self.norm_f = lambda x: (x - x.mean()) / (x.std() + 1e-5)
        self.lm_head = np.random.randn(n_classes, d_model) * 0.01

    def forward(self, x):
        for layer in self.layers:
            x = layer.forward(x)
        x = self.norm_f(x)
        logits = np.einsum('bd,cd->bc', x, self.lm_head)
        return logits
`,
  inputOutputSpec: [
    { input: 'Sequential input tensor x of shape (batch_size, seq_len, d_model) with financial time series embeddings', output: 'Output tensor of shape (batch_size, seq_len, d_model) with state-enriched representations at each time step' },
    { input: 'Ultra-long financial time series (tick data, order flow) spanning thousands to millions of time steps', output: 'Final hidden state h_T of shape (batch_size, d_state) compactly summarizing the entire input history' },
    { input: 'Real-time streaming market data arriving one observation at a time for low-latency inference', output: 'Incrementally updated hidden state and prediction with O(d_model × d_state) cost per new observation' },
    { input: 'Multi-resolution inputs where different features arrive at different frequencies (trades vs. fundamentals)', output: 'Fused representation combining information across time scales with selective attention to relevant temporal patterns' },
  ],
  failureModes: [
    { condition: 'The underlying data-generating process has sharp discontinuities or regime changes that violate linear dynamics assumptions', consequence: 'SSM fails to capture abrupt transitions, producing smoothed predictions that lag behind genuine regime shifts in financial markets', mitigation: 'Combine with regime detection modules, use selective gating with large Δ values at change points, and apply change-point detection preprocessing' },
    { condition: 'Insufficient training data to learn the input-dependent selective parameters B_t, C_t, Δ_t effectively', consequence: 'Model defaults to near-time-invariant dynamics, losing the key advantage of selective SSM over fixed-parameter S4', mitigation: 'Start with pretrained S4 initialization, use data augmentation with time warping, and fine-tune with regularization on selective parameters' },
    { condition: 'Numerical instability in the discretization step when Δ values become extremely small or large', consequence: 'Exploding or vanishing hidden state values that corrupt the recurrence and degrade prediction quality', mitigation: 'Clamp Δ to reasonable bounds (e.g., [1e-4, 10]), use careful ZOH discretization, and monitor hidden state norms during training' },
  ],
};

export default dossier;
