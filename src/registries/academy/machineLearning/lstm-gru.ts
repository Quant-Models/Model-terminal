// ============================================================================
// Academy dossier — LSTM_GRU
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'LSTM_GRU',
  name: 'LSTM and GRU Recurrent Neural Networks',
  domain: 'Machine Learning & Alternative Data',
  domainColor: DOMAIN_COLORS['Machine Learning & Alternative Data'],
  theoreticalContext: `Long Short-Term Memory (LSTM) and Gated Recurrent Unit (GRU) networks are specialized recurrent architectures designed to learn long-range temporal dependencies in sequential data through gating mechanisms that regulate information flow. LSTMs maintain a separate cell state and employ three gates—input, forget, and output—to selectively write, retain, and read memory, mitigating the vanishing gradient problem that plagues vanilla RNNs. GRUs simplify this by merging the cell and hidden states and using only two gates (reset and update), achieving comparable performance with fewer parameters and faster training. Both architectures process sequences by maintaining a hidden state h_t that encodes historical information and is updated at each time step via nonlinear transformations gated by learned sigmoid activations. In quantitative finance, these models capture temporal patterns in tick data, order flow dynamics, earnings call transcripts, and multi-step price forecasting, where the sequential ordering of information is critical. The bidirectional variant enables modeling both past and future context in non-causal tasks like sentiment classification, while attention mechanisms allow selective focus on relevant time steps.`,
  baselineAssumptions: [
    'Temporal dependencies in the data span multiple time steps and cannot be captured by Markov models of low order.',
    'The gating mechanism can learn to selectively forget irrelevant historical information while retaining long-term patterns.',
    'Sequential ordering of input features carries meaningful information beyond static cross-sectional relationships.',
    'Sufficient training sequences are available to learn stable gradient flow through many unrolled time steps.',
    'The noise-to-signal ratio at individual time steps is high, requiring the model to aggregate information over extended windows.',
  ],
  mathematicalFoundation: [
    'LSTM gates: f_t = σ(W_f·[h_{t-1}, x_t] + b_f), i_t = σ(W_i·[h_{t-1}, x_t] + b_i), o_t = σ(W_o·[h_{t-1}, x_t] + b_o)',
    'LSTM cell state: c_t = f_t ⊙ c_{t-1} + i_t ⊙ tanh(W_c·[h_{t-1}, x_t] + b_c), h_t = o_t ⊙ tanh(c_t)',
    'GRU gates: z_t = σ(W_z·[h_{t-1}, x_t] + b_z), r_t = σ(W_r·[h_{t-1}, x_t] + b_r) (update and reset gates)',
    'GRU hidden state: h̃_t = tanh(W·[r_t ⊙ h_{t-1}, x_t]), h_t = (1-z_t)⊙h_{t-1} + z_t⊙h̃_t (interpolation between old and new)',
  ],
  implementationCode: `
import numpy as np

class GRUCell:
    def __init__(self, input_size, hidden_size):
        self.hidden_size = hidden_size
        scale = np.sqrt(2.0 / (input_size + hidden_size))
        self.W_z = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.W_r = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.W_h = np.random.randn(hidden_size, input_size + hidden_size) * scale
        self.b_z = np.zeros((hidden_size, 1))
        self.b_r = np.zeros((hidden_size, 1))
        self.b_h = np.zeros((hidden_size, 1))

    def sigmoid(self, x):
        return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

    def forward(self, x_t, h_prev):
        combined = np.vstack([h_prev, x_t])
        z = self.sigmoid(self.W_z @ combined + self.b_z)
        r = self.sigmoid(self.W_r @ combined + self.b_r)
        h_hat = np.tanh(self.W_h @ np.vstack([r * h_prev, x_t]) + self.b_h)
        h_new = (1 - z) * h_prev + z * h_hat
        return h_new, h_new

class LSTMGRUModel:
    def __init__(self, input_size, hidden_size, output_size, cell_type='gru'):
        self.cell_type = cell_type
        self.hidden_size = hidden_size
        if cell_type == 'gru':
            self.cell = GRUCell(input_size, hidden_size)
        self.W_out = np.random.randn(output_size, hidden_size) * 0.01
        self.b_out = np.zeros((output_size, 1))

    def forward_sequence(self, X_seq):
        h = np.zeros((self.hidden_size, 1))
        outputs = []
        for t in range(X_seq.shape[0]):
            x_t = X_seq[t:t+1, :].T
            h, _ = self.cell.forward(x_t, h)
            y_t = self.W_out @ h + self.b_out
            outputs.append(y_t)
        return np.array(outputs).squeeze(-1)
`,
  inputOutputSpec: [
    { input: 'Time series tensor X of shape (batch_size, sequence_length, n_features) with sequential financial data points', output: 'Hidden state representations h_t of shape (batch_size, hidden_size) encoding temporal patterns at each step' },
    { input: 'Sequence of embeddings or numerical features representing ordered events (trades, news, quotes)', output: 'Per-timestep predictions of shape (batch_size, seq_len, output_size) for sequence-to-sequence forecasting' },
    { input: 'Initial hidden state h_0 or cell state c_0 as zeros or learned initializations', output: 'Final hidden state h_T as a fixed-length vector summary of the entire input sequence' },
    { input: 'Bidirectional context with both forward and backward sequences for non-causal sequence classification', output: 'Concatenated forward and backward hidden states providing full-context representations' },
  ],
  failureModes: [
    { condition: 'Vanishing or exploding gradients during backpropagation through time on very long sequences', consequence: 'Model fails to learn dependencies beyond a limited time horizon, losing critical long-term financial patterns', mitigation: 'Apply gradient clipping, use teacher forcing, initialize forget gate bias to 1.0, and limit sequence length with hierarchical processing' },
    { condition: 'Overfitting on small financial time series datasets with limited independent sequences', consequence: 'Model memorizes training sequences and fails to generalize to unseen market regimes or assets', mitigation: 'Use dropout on recurrent connections, apply L2 weight decay, employ data augmentation with time warping, and use cross-validation across time' },
    { condition: 'Concept drift where market dynamics shift significantly between training and deployment periods', consequence: 'Temporal patterns learned during training become obsolete, causing systematic prediction errors', mitigation: 'Implement online learning with sliding windows, use regime detection to adapt, and retrain periodically on recent data' },
  ],
};

export default dossier;
