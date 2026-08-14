// ============================================================================
// Academy dossier — BOLLINGER_BANDS
// ============================================================================
import type { AcademyDossier } from '../index';
import { DOMAIN_COLORS } from '../../../shared/types/newModels';

const dossier: AcademyDossier = {
  id: 'BOLLINGER_BANDS',
  name: 'Bollinger Bands — Volatility-Based Mean-Reversion Signals',
  domain: 'Statistical Arbitrage & Econometrics',
  domainColor: DOMAIN_COLORS['Statistical Arbitrage & Econometrics'],
  theoreticalContext: `Bollinger Bands, developed by John Bollinger in the 1980s and popularized in his 2001 book "Bollinger on Bollinger Bands," are a technical analysis tool that adapts the width of price channels to the realized volatility of an asset. The bands consist of a central simple moving average (SMA) flanked by upper and lower bands placed at k standard deviations above and below the SMA, creating a dynamic envelope that expands during volatile periods and contracts during quiet regimes. The conceptual foundation is rooted in the empirical observation that asset prices, when stationary or mean-reverting around a trend, spend approximately 95% of the time within two standard deviations of their moving average — analogous to the 95% rule for the normal distribution. When prices touch or exceed the bands, they are interpreted as statistically extreme relative to recent price behavior, generating mean-reversion trading signals. The complementary %B indicator quantifies the normalized position of price within the band, while the Bandwidth indicator measures the relative width of the envelope, with narrow bandwidth ("squeeze") periods historically preceding volatility expansions. Bollinger Bands occupy a unique space at the intersection of technical trading and quantitative finance: while traditionally used by discretionary traders, the framework has been formalized into systematic mean-reversion strategies with statistically rigorous entry and exit thresholds.`,
  baselineAssumptions: [
    'The price series is at least locally stationary over the rolling window, so that the rolling mean and standard deviation are meaningful summary statistics.',
    'Price deviations from the moving average follow a approximately normal (or symmetric) distribution, so that k = 2 captures ~95% of the price distribution.',
    'The chosen window length n is long enough to provide stable estimates of the mean and variance but short enough to be responsive to regime changes.',
    'Mean reversion is the dominant short-term price dynamic: extreme deviations tend to revert toward the moving average rather than persist or accelerate.',
    'The multiplier k is fixed; the bands adapt to volatility solely through the rolling standard deviation σ_t, not through time-varying k.',
    'No structural breaks or trend changes occur within the estimation window that would invalidate the stationary-SMA assumption.',
    'Trading signals are interpreted as mean-reversion opportunities, not breakout signals — the framework assumes the price will revert toward the SMA.',
  ],
  mathematicalFoundation: [
    '\\text{SMA}_t = \\frac{1}{n}\\sum_{i=0}^{n-1} P_{t-i} \\quad \\text{(simple moving average over window } n\\text{)}',
    '\\sigma_t = \\sqrt{\\frac{1}{n-1}\\sum_{i=0}^{n-1}(P_{t-i} - \\text{SMA}_t)^2} \\quad \\text{(rolling sample standard deviation)}',
    '\\text{Upper}_t = \\text{SMA}_t + k \\cdot \\sigma_t, \\quad \\text{Lower}_t = \\text{SMA}_t - k \\cdot \\sigma_t \\quad \\text{(band construction)}',
    '\\%B_t = \\frac{P_t - \\text{Lower}_t}{\\text{Upper}_t - \\text{Lower}_t} = \\frac{P_t - \\text{SMA}_t + k\\sigma_t}{2k\\sigma_t} \\quad \\text{(normalized band position)}',
    '\\text{Bandwidth}_t = \\frac{\\text{Upper}_t - \\text{Lower}_t}{\\text{SMA}_t} = \\frac{2k\\sigma_t}{\\text{SMA}_t} \\quad \\text{(relative volatility measure)}',
  ],
  implementationCode: `import numpy as np

def bollinger_bands(prices, n=20, k=2.0):
    """
    Compute Bollinger Bands, %B, and Bandwidth for a price series.

    Parameters
    ----------
    prices : np.ndarray — closing price series
    n : int — rolling window length
    k : float — standard deviation multiplier

    Returns
    -------
    dict with sma, upper, lower, pct_b, bandwidth, squeeze_signal
    """
    T = len(prices)
    sma = np.full(T, np.nan)
    upper = np.full(T, np.nan)
    lower = np.full(T, np.nan)
    pct_b = np.full(T, np.nan)
    bandwidth = np.full(T, np.nan)
    for t in range(n - 1, T):
        window = prices[t - n + 1:t + 1]
        sma[t] = np.mean(window)
        std = np.std(window, ddof=1)
        upper[t] = sma[t] + k * std
        lower[t] = sma[t] - k * std
        band_width = upper[t] - lower[t]
        if band_width > 0:
            pct_b[t] = (prices[t] - lower[t]) / band_width
        else:
            pct_b[t] = 0.5
        if sma[t] > 0:
            bandwidth[t] = band_width / sma[t]
    bw_valid = bandwidth[~np.isnan(bandwidth)]
    bw_p20 = np.percentile(bw_valid, 20) if len(bw_valid) > 0 else 0
    squeeze = np.where(bandwidth < bw_p20, 1, 0).astype(int)
    signals = np.where(pct_b > 1.0, 'OVERBOUGHT',
              np.where(pct_b < 0.0, 'OVERSOLD',
              np.where(squeeze == 1, 'SQUEEZE', 'NORMAL')))
    return {
        'sma': sma, 'upper': upper, 'lower': lower,
        'pct_b': pct_b, 'bandwidth': bandwidth,
        'squeeze': squeeze, 'signals': signals,
        'squeeze_threshold': bw_p20
    }

def bollinger_trading_signals(prices, n=20, k=2.0, entry_z=2.0, exit_z=0.5):
    """
    Generate mean-reversion trading signals from Bollinger Bands.

    Parameters
    ----------
    prices : np.ndarray — price series
    n : int — SMA window
    k : float — band multiplier
    entry_z : float — z-score threshold for entry
    exit_z : float — z-score threshold for exit

    Returns
    -------
    dict with position (+1 long, -1 short, 0 flat), entries, exits, z_scores
    """
    bb = bollinger_bands(prices, n, k)
    T = len(prices)
    z_scores = np.full(T, np.nan)
    for t in range(n - 1, T):
        std = np.std(prices[t - n + 1:t + 1], ddof=1)
        if std > 0:
            z_scores[t] = (prices[t] - bb['sma'][t]) / std
        else:
            z_scores[t] = 0.0
    position = np.zeros(T, dtype=int)
    current_pos = 0
    for t in range(n - 1, T):
        z = z_scores[t]
        if np.isnan(z):
            continue
        if current_pos == 0:
            if z > entry_z:
                current_pos = -1
            elif z < -entry_z:
                current_pos = 1
        elif current_pos == 1:
            if z > -exit_z:
                current_pos = 0
        elif current_pos == -1:
            if z < exit_z:
                current_pos = 0
        position[t] = current_pos
    return {
        'position': position, 'z_scores': z_scores,
        'pct_b': bb['pct_b'], 'bandwidth': bb['bandwidth'],
        'squeeze': bb['squeeze']
    }

def bollinger_regime_detection(prices, n=20, k=2.0):
    """Classify current market regime based on %B and Bandwidth."""
    bb = bollinger_bands(prices, n, k)
    T = len(prices)
    regime = []
    for t in range(T):
        pct = bb['pct_b'][t]
        bw = bb['bandwidth'][t]
        sq = bb['squeeze'][t]
        if np.isnan(pct):
            regime.append('UNKNOWN')
            continue
        if sq == 1:
            regime.append('SQUEEZE')
        elif pct > 1.0:
            regime.append('UPPER_BREAKOUT')
        elif pct < 0.0:
            regime.append('LOWER_BREAKOUT')
        elif bw is not None and not np.isnan(bw) and bw > np.percentile(bb['bandwidth'][~np.isnan(bb['bandwidth'])], 80):
            regime.append('HIGH_VOL_EXPANSION')
        else:
            regime.append('NORMAL')
    return {'regime': np.array(regime), **bb}`,
  inputOutputSpec: [
    { input: 'prices — 1D array of closing prices', output: 'sma — simple moving average central line over the rolling window' },
    { input: 'n — rolling window length (default 20)', output: 'upper, lower — upper and lower band boundaries at SMA ± k·σ' },
    { input: 'k — standard deviation multiplier (default 2.0)', output: 'pct_b — normalized band position (0 = lower band, 0.5 = SMA, 1 = upper band)' },
    { input: 'squeeze_threshold — percentile below which bandwidth triggers squeeze signal', output: 'bandwidth — relative band width = 2kσ/SMA (measures volatility regime)' },
    { input: 'entry_z, exit_z — z-score thresholds for mean-reversion position entry/exit', output: 'signals — regime labels: NORMAL, OVERBOUGHT, OVERSOLD, SQUEEZE' },
    { input: 'Rolling standard deviation σ_t for signal normalization', output: 'position — current position: +1 (long), -1 (short), 0 (flat)' },
  ],
  failureModes: [
    { condition: 'Trending market: the asset exhibits a strong directional trend rather than mean reversion', consequence: 'Bollinger Band mean-reversion signals produce systematic losses because price "walks the band" — consistently touching the upper or lower band without reverting', mitigation: 'Filter signals using a trend indicator (e.g., ADX > 25 indicates trending); only trade mean-reversion when the long-term trend is flat (ADX < 20) or when the spread from a cointegrated benchmark is reverting' },
    { condition: 'Window length n is too short, producing noisy SMA and σ estimates', consequence: 'Bands are erratic and trigger frequent false signals from estimation noise rather than genuine price extremes', mitigation: 'Use n ≥ 20 for daily data; validate with in-sample signal stability analysis; apply exponential-weighted moving average (EWMA) as a more responsive alternative to SMA' },
    { condition: 'Volatility regime change (abrupt shift in variance)', consequence: 'Bands are initially too wide (using old low-volatility σ) or too narrow (using old high-volatility σ), producing mis-timed signals during the transition', mitigation: 'Monitor bandwidth for regime shifts; apply exponentially weighted σ with shorter lookback during detected transitions; cross-validate with VIX or realized volatility regime indicators' },
    { condition: 'Fat-tailed return distribution (excess kurtosis)', consequence: 'The normal-distribution-based k = 2 threshold underestimates the frequency of extreme deviations; >5% of observations fall outside the bands even during normal periods, generating excessive signals', mitigation: 'Use empirical quantile-based bands (e.g., 5th and 95th percentiles) instead of k·σ; or increase k to 2.5 or 3.0 for assets with known fat tails' },
    { condition: 'Non-synchronous prices or stale data within the rolling window', consequence: 'The rolling SMA and σ are computed on mixed-frequency or stale observations, distorting the band positions and generating spurious signals', mitigation: 'Ensure all prices in the window are from the same trading session; for illiquid assets, use a minimum-observation threshold (e.g., at least n observations with trades in the window)' },
    { condition: 'Overfitting: n and k are optimized on historical data without out-of-sample validation', consequence: 'In-sample performance is inflated; the strategy produces losses out of sample because the optimized parameters captured noise specific to the training period', mitigation: 'Perform walk-forward or rolling-origin cross-validation; report both in-sample and out-of-sample Sharpe ratios; use conservative defaults (n=20, k=2) and only adjust with economic justification' },
  ],
};

export default dossier;
