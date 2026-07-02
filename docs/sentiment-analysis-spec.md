# Sentiment Analysis — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Transformer-Based Document Sentiment Classification
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

A pre-trained language model encodes the input document into a dense representation. The [CLS] token's hidden state $h_{\text{CLS}}$ is passed through a linear classifier with softmax output:

$$P(y=c|x) = \text{softmax}(W \cdot h_{\text{CLS}} + b) = \frac{e^{W_c \cdot h_{\text{CLS}} + b_c}}{\sum_{j=1}^C e^{W_j \cdot h_{\text{CLS}} + b_j}}$$

Cross-entropy is minimized during training:

$$\mathcal{L} = -\frac{1}{N} \sum_{i=1}^N \sum_{c=1}^C y_{i,c} \log P(y_i=c | x_i)$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Max Sequence Length** | $L$ | $[32, 512]$ | $128$ | Maximum token count per document |
| **Batch Size** | $B$ | $[4, 64]$ | $32$ | Samples per gradient step |
| **Epochs** | $E$ | $[1, 10]$ | $5$ | Training passes over the data |
| **Learning Rate** | $\eta$ | $[1e-6, 1e-3]$ | $2e-5$ | AdamW peak learning rate |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

**Per-Document:**
- Predicted sentiment label with probability
- Per-class probability distribution
- Top-3 most influential tokens (via gradient-based attribution)

**Aggregate:**
- Document-level sentiment distribution (pie/bar)
- Average confidence score across all documents
- Sentiment drift over time (if documents are ordered temporally)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Sentiment Distribution (180px):** Donut chart with three segments: positive (green, 0-100%), negative (red), neutral (gray). Animated arc transitions on new predictions.

**2. Confidence Score (100px):** Single-number KPI display with color-coded badge. Green ($\geq 0.8$), amber ($\geq 0.5$), red ($< 0.5$).

**3. Token Attribution (160px):** Horizontal bar chart of the top-5 positive and top-5 negative tokens by attribution score. Token text as y-axis labels.

**4. Sentiment Timeline (180px):** Scrolling line chart of sentiment polarity scores for the last 30 documents. Moving average (window=5) overlay in dashed white.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  SENTIMENT ENGINE  │───▶│  OUTPUT MATRIX   │
│  • L, B      │    │                    │    │  • Label + Conf  │
│  • E, η      │    │  Tokenize → LM     │    │  • Class Probs   │
│  • documents │    │  → [CLS] hidden    │    │  • Attribution   │
│              │    │  → Softmax layer   │    │  • Drift Stats   │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │        VISUALIZATION LAYER            │
                           │  • Donut Chart (Recharts)            │
                           │  • Confidence Badge (Custom SVG)     │
                           │  • Token Attribution (BarChart)      │
                           │  • Sentiment Timeline (Line)         │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **15ms** (Desk 3). Complexity dominated by the transformer encoder: $O(L^2 \cdot d)$. Batch inference amortizes overhead.
