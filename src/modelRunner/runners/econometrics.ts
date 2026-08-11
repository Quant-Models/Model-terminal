// ============================================================================
// Econometrics & time-series runners: GARCH, BOLLINGER_BANDS, ARIMA, OU_PROCESS
//
// All series generators are seeded and deterministic so results are
// reproducible and unit-testable.
// ============================================================================

import { garchPersistence, garchUnconditionalVol } from '../../math/garch';
import { bollingerBands, garchForecast } from '../../math/valuation';
import { hurstExponent } from '../../math/timeSeries';
import { ValidationBuilder } from '../validation';
import type { ModelParams, ModelRunResult, ModelRunner } from '../types';
import { mulberry32, seededGaussian, r2, r4 } from './helpers';

// ---------------------------------------------------------------------------
// GARCH(1,1)
// ---------------------------------------------------------------------------

const garchRunner: ModelRunner = {
  modelId: 'GARCH',
  name: 'GARCH(1,1) Volatility Model',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'omega', 'omega', { min: 1e-12, max: 1 });
    vb.requireNumber(params, 'alpha', 'alpha', { min: 0, max: 1 });
    vb.requireNumber(params, 'beta', 'beta', { min: 0, max: 1 });
    vb.optionalNumber(params, 'nDays', 30, 'Forecast horizon', { integer: true, clamp: true, min: 5, max: 1000 });
    const a = vb.requireNumber(params, 'alpha', 'alpha', { min: 0, max: 1 });
    const b = vb.requireNumber(params, 'beta', 'beta', { min: 0, max: 1 });
    const omega = vb.requireNumber(params, 'omega', 'omega', { min: 1e-12, max: 1 });
    const persistence = garchPersistence(a, b, 0, 'GARCH');
    if (persistence >= 1) {
      vb.dependencyError(
        'persistence',
        `GARCH persistence (alpha + beta = ${r2(persistence)}) must be < 1 for stationarity.`,
      );
    }
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const omega = vb.requireNumber(params, 'omega', 'omega', { min: 1e-12, max: 1 });
    const alpha = vb.requireNumber(params, 'alpha', 'alpha', { min: 0, max: 1 });
    const beta = vb.requireNumber(params, 'beta', 'beta', { min: 0, max: 1 });
    const nDays = vb.optionalNumber(params, 'nDays', 30, 'Forecast horizon', { integer: true, clamp: true, min: 5, max: 1000 });

    const persistence = garchPersistence(alpha, beta, 0, 'GARCH');
    const unconditionalVol = garchUnconditionalVol(omega, persistence);
    const steadyVariance = unconditionalVol * unconditionalVol;
    const lastShockSquared = steadyVariance * 2;
    const forecastVariance = garchForecast(omega, alpha, beta, steadyVariance, lastShockSquared, nDays);
    const forecastVol = forecastVariance.map((v) => Math.sqrt(Math.max(v, 0)));

    return {
      metrics: {
        primary: r4(unconditionalVol),
        label: 'Unconditional Volatility',
        unit: 'Annualized vol (decimal)',
        unconditional_vol_pct: r2(unconditionalVol * 100),
        persistence: r4(persistence),
        first_day_vol: r4(forecastVol[0]),
        terminal_day_vol: r4(forecastVol[forecastVol.length - 1]),
        omega,
        alpha,
        beta,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: nDays }, (_, i) => `t${i + 1}`),
        forecast_volatility: forecastVol.map(r4),
        forecast_variance: forecastVariance.map(r4),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Bollinger Bands
// ---------------------------------------------------------------------------

const bollingerRunner: ModelRunner = {
  modelId: 'BOLLINGER_BANDS',
  name: 'Bollinger Bands',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'period', 20, 'Lookback period', { integer: true, clamp: true, min: 2, max: 250 });
    vb.optionalNumber(params, 'numStdDev', 2, 'Std dev multiples', { clamp: true, min: 0.5, max: 4 });
    vb.optionalNumber(params, 'nDays', 30, 'Series length', { integer: true, clamp: true, min: 10, max: 1000 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const period = vb.optionalNumber(params, 'period', 20, 'Lookback period', { integer: true, clamp: true, min: 2, max: 250 });
    const k = vb.optionalNumber(params, 'numStdDev', 2, 'Std dev multiples', { clamp: true, min: 0.5, max: 4 });
    const nDays = vb.optionalNumber(params, 'nDays', 30, 'Series length', { integer: true, clamp: true, min: 10, max: 1000 });

    const rand = mulberry32(period * 7919 + nDays);
    const closes: number[] = [];
    let price = 100;
    for (let i = 0; i < nDays; i++) {
      price *= 1 + 0.0005 + 0.02 * seededGaussian(rand);
      closes.push(price);
    }
    const bands = bollingerBands(closes, period, k);
    const last = bands[bands.length - 1];
    const bandWidth = (last.upper - last.lower) / last.mid;
    const percentB = (last.mid - last.lower) / (last.upper - last.lower);

    const lastClose = closes[closes.length - 1];
    const squeeze = lastClose < last.upper && lastClose > last.lower;

    return {
      metrics: {
        primary: r4(lastClose),
        label: 'Latest Close',
        unit: 'USD',
        upper_band: r4(last.upper),
        middle_band: r4(last.mid),
        lower_band: r4(last.lower),
        band_width_pct: r2(bandWidth * 100),
        percent_b: r2(percentB),
        in_squeeze: squeeze,
        period,
        num_std_dev: k,
      },
      visualization_data: {
        modelType: 'line',
        bins: closes.map((_, i) => `t${i + 1}`),
        closes: closes.map(r4),
        upper_band: bands.map((b) => r4(b.upper)),
        middle_band: bands.map((b) => r4(b.mid)),
        lower_band: bands.map((b) => r4(b.lower)),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// ARIMA
// ---------------------------------------------------------------------------

function arimaSeries(p: number, d: number, q: number, nDays: number): number[] {
  const rand = mulberry32(p * 10000 + d * 1000 + q * 100 + nDays);
  const innovations = Array.from({ length: nDays }, () => 0.01 * seededGaussian(rand));
  const x: number[] = [];

  for (let i = 0; i < nDays; i++) {
    let v = innovations[i];
    for (let j = 1; j <= p && i - j >= 0; j++) {
      v += (0.4 / j) * x[i - j];
    }
    x.push(v);
  }

  let out = x;
  for (let diff = 0; diff < d; diff++) {
    const next: number[] = [];
    for (let i = 1; i < out.length; i++) {
      next.push(out[i] - out[i - 1]);
    }
    out = next;
  }
  return out;
}

const arimaRunner: ModelRunner = {
  modelId: 'ARIMA',
  name: 'ARIMA Time-Series Model',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.optionalNumber(params, 'p', 0, 'AR order p', { integer: true, clamp: true, min: 0, max: 10 });
    vb.optionalNumber(params, 'd', 0, 'Difference order d', { integer: true, clamp: true, min: 0, max: 3 });
    vb.optionalNumber(params, 'q', 0, 'MA order q', { integer: true, clamp: true, min: 0, max: 10 });
    vb.optionalNumber(params, 'nDays', 20, 'Series length', { integer: true, clamp: true, min: 10, max: 1000 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const p = vb.optionalNumber(params, 'p', 0, 'AR order p', { integer: true, clamp: true, min: 0, max: 10 });
    const d = vb.optionalNumber(params, 'd', 0, 'Difference order d', { integer: true, clamp: true, min: 0, max: 3 });
    const q = vb.optionalNumber(params, 'q', 0, 'MA order q', { integer: true, clamp: true, min: 0, max: 10 });
    const nDays = vb.optionalNumber(params, 'nDays', 20, 'Series length', { integer: true, clamp: true, min: 10, max: 1000 });

    const series = arimaSeries(p, d, q, nDays);
    const last = series[series.length - 1];
    const forecast = last + series[series.length - 1] - (series[series.length - 2] ?? last);
    const hurst = hurstExponent(series);

    return {
      metrics: {
        primary: r4(last),
        label: 'Series Level (last obs)',
        unit: 'Return (decimal)',
        one_step_forecast: r4(forecast),
        hurst_exponent: r2(hurst),
        regime: hurst > 0.5 ? 'persistent' : hurst < 0.5 ? 'mean-reverting' : 'random-walk',
        p,
        d,
        q,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: series.length }, (_, i) => `t${i + 1}`),
        series: series.map(r4),
        forecast: Array.from({ length: series.length - 1 }, () => 0).concat(r4(forecast)),
      },
    };
  },
};

// ---------------------------------------------------------------------------
// Ornstein-Uhlenbeck process
// ---------------------------------------------------------------------------

const ouRunner: ModelRunner = {
  modelId: 'OU_PROCESS',
  name: 'Ornstein-Uhlenbeck Process',
  validate(params) {
    const vb = new ValidationBuilder();
    vb.requireNumber(params, 'mu', 'Long-run mean', { min: -1e9, max: 1e9 });
    vb.requireNumber(params, 'kappa', 'Mean-reversion speed', { min: 0, max: 20 });
    vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    vb.requireNumber(params, 'x0', 'Initial level', { min: -1e9, max: 1e9 });
    vb.requireNumber(params, 'T', 'Horizon (years)', { min: 1e-6, max: 100 });
    vb.optionalNumber(params, 'steps', 252, 'Steps', { integer: true, clamp: true, min: 10, max: 5000 });
    return vb.toStatus();
  },
  run(params) {
    const vb = new ValidationBuilder();
    const mu = vb.requireNumber(params, 'mu', 'Long-run mean', { min: -1e9, max: 1e9 });
    const kappa = vb.requireNumber(params, 'kappa', 'Mean-reversion speed', { min: 0, max: 20 });
    const sigma = vb.requireNumber(params, 'sigma', 'Volatility', { min: 1e-6, max: 5 });
    const x0 = vb.requireNumber(params, 'x0', 'Initial level', { min: -1e9, max: 1e9 });
    const T = vb.requireNumber(params, 'T', 'Horizon (years)', { min: 1e-6, max: 100 });
    const steps = vb.optionalNumber(params, 'steps', 252, 'Steps', { integer: true, clamp: true, min: 10, max: 5000 });

    const dt = T / steps;
    const rand = mulberry32(Math.round(kappa * 10000) + Math.round(sigma * 100000) + steps);
    const path: number[] = [];
    let x = x0;
    for (let i = 0; i < steps; i++) {
      x += kappa * (mu - x) * dt + sigma * Math.sqrt(dt) * seededGaussian(rand);
      path.push(x);
    }

    const steadyStateVol = sigma / Math.sqrt(2 * kappa);
    const halfLife = kappa > 0 ? Math.log(2) / kappa : Infinity;

    return {
      metrics: {
        primary: r4(x),
        label: 'Terminal Level',
        unit: 'Level',
        steady_state_vol: r4(steadyStateVol),
        half_life_years: Number.isFinite(halfLife) ? r2(halfLife) : null,
        mean_reversion_speed: kappa,
        long_run_mean: mu,
      },
      visualization_data: {
        modelType: 'line',
        bins: Array.from({ length: steps }, (_, i) => `t${i + 1}`),
        path: path.map(r4),
      },
    };
  },
};

export const econometricsRunners: ModelRunner[] = [
  garchRunner,
  bollingerRunner,
  arimaRunner,
  ouRunner,
];
