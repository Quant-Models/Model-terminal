# FinBERT Financial Sentiment — Technical Specification

> **Domain:** Machine Learning & Alternative Data
> **Engine:** Fine-tuned BERT Transformer for Financial Text
> **Version:** 1.0.0

---

## 📊 1. The Mathematical Core

FinBERT applies a pre-trained BERT encoder to financial text, producing contextual token embeddings. The [CLS] token's hidden state feeds into a classification head:

$$\text{Logits} = W \cdot \text{BERT}([\text{CLS}] \; \text{text} \; [\text{SEP}]) + b$$

The probability distribution over $C$ sentiment classes (positive, negative, neutral):

$$P(y=c|x) = \text{softmax}(\text{Logits}_c) = \frac{e^{\text{Logits}_c}}{\sum_{j=1}^C e^{\text{Logits}_j}}$$

Cross-entropy loss during fine-tuning:

$$\mathcal{L} = -\sum_{i=1}^N \log P(y_i|x_i)$$

---

## ⚙️ 2. What Data It Needs (The Input Parameters)

| Parameter | Symbol | Domain | Default | Description |
|-----------|--------|--------|---------|-------------|
| **Max Sequence Length** | $L$ | $[32, 512]$ | $128$ | Maximum token count per document |
| **Batch Size** | $B$ | $[4, 64]$ | $16$ | Samples per gradient step |
| **Epochs** | $E$ | $[1, 10]$ | $3$ | Fine-tuning passes over the corpus |
| **Learning Rate** | $\eta$ | $[1e-6, 1e-3]$ | $2e-5$ | AdamW peak learning rate |

---

## 📈 3. What It Shows After Execution (The Detailed Output)

**Classification:**
- Sentiment probabilities per class (positive, negative, neutral)
- Predicted label with confidence score
- Attention weight distribution across input tokens

**Model Metrics:**
- Accuracy, precision, recall, F1 on test split
- Confusion matrix across all three sentiment classes
- ROC-AUC per class (one-vs-rest)

---

## 🎨 4. The Live Output Animation (Right Panel)

**1. Sentiment Gauge (160px):** Three-segment horizontal bar showing predicted probabilities (green=positive, red=negative, gray=neutral). Dominant segment pulses briefly on update.

**2. Attention Heatmap (200px):** Token-level attention weights from the [CLS] token to the final layer. Tokens on x-axis, attention heads on y-axis. Brighter = higher influence on classification.

**3. Confidence Timeline (140px):** Rolling line chart of sentiment scores for the last 20 documents. Each class shown as a separate colored line (positive=green, negative=red, neutral=gray).

**4. Token Importance Bars (120px):** Top-10 tokens ranked by attention weight, displayed as horizontal bars with the token text as the label.

---

## 🔄 Engine Architecture & Data Flow

```
┌──────────────┐    ┌────────────────────┐    ┌──────────────────┐
│  PARAMETERS  │───▶│  FINBERT ENGINE    │───▶│  OUTPUT MATRIX   │
│  • L, B      │    │                    │    │  • Sentiment     │
│  • E, η      │    │  Tokenize → BERT   │    │  • Attention     │
│  • text      │    │  → [CLS] hidden    │    │  • Confidence    │
│              │    │  → Linear head     │    │  • F1 / Acc      │
└──────────────┘    └────────────────────┘    └────────┬─────────┘
                                                       │
                                                       ▼
                           ┌───────────────────────────────────────┐
                           │         VISUALIZATION LAYER           │
                           │  • Sentiment Gauge (Custom SVG)      │
                           │  • Attention Heatmap (Recharts)      │
                           │  • Confidence Timeline (Recharts)    │
                           │  • Token Importance (BarChart)       │
                           └───────────────────────────────────────┘
```

### Computation Timing

Full pipeline executes in **25ms** (Desk 3). BERT encoder is $O(L^2 \cdot d)$ per sample due to self-attention. Batch inference reduces marginal cost.
