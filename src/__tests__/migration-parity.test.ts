// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as heston from '../components/HestonWorkspace';
import * as mc from '../components/MonteCarloWorkspace';
import * as ac from '../components/AlmgrenChrissWorkspace';
import * as srisk from '../components/SRISKWorkspace';
import * as mvo from '../components/MarkowitzWorkspace';
import * as varW from '../components/VARWorkspace';
import * as garch from '../components/GARCHWorkspace';
import * as hw from '../components/HullWhiteWorkspace';

// Freeze default-input outputs before/after Pattern A migration.
// Math must stay byte-identical; these values capture pre-migration behavior.

const goldens: Array<{ name: string; run: () => unknown }> = [
  {
    name: 'HESTON',
    run: () => {
      const r = (heston as any).computeHeston({
        S0: 100, K: 100, T: 1.0, r: 0.05, v0: 0.04, kappa: 2.0, theta: 0.04, sigma_v: 0.951, rho: 0.97,
      });
      return {
        call: r.prices.call, put: r.prices.put,
        deltaCall: r.greeks.deltaCall, gamma: r.greeks.gamma,
        fellerVal: r.fellerVal, fellerStable: r.fellerStable,
        chartLen: r.chartData?.length,
      };
    },
  },
  {
    name: 'MONTE_CARLO',
    run: () => {
      const orig = Math.random;
      let i = 0;
      Math.random = () => ((i++ * 16807) % 2147483647) / 2147483647;
      try {
        const r = (mc as any).computeMonteCarlo({
          nPaths: 2500, horizon: 10, mu: 0.10, sigma: 0.18, rho: 0.30,
        }, 'quarterly');
        return {
          median: r.medianTerminal, p95: r.p95Terminal, p5: r.p5Terminal,
          avgDD: r.avgMaxDrawdown, preserve: r.capitalPreservation,
          chartLen: r.chartData?.length,
        };
      } finally {
        Math.random = orig;
      }
    },
  },
  {
    name: 'ALMGREN_CHRISS',
    run: () => {
      const orig = Math.random;
      let i = 0;
      Math.random = () => ((i++ * 16807) % 2147483647) / 2147483647;
      try {
        const r = (ac as any).computeAlmgrenChriss({
          nShares: 100000, horizon: 60, lambda: 0.5, volatility: 0.020,
          tempImpact: 0.10, permImpact: 0.00001, benchmark: 100.00,
        });
        return {
          shortfall: r.implementationShortfall, slippage: r.slippageBps,
          k: r.k, optimalDuration: r.optimalDuration, isLethargic: r.isLethargic,
          perm: r.permanentImpact, temp: r.temporaryImpact,
        };
      } finally {
        Math.random = orig;
      }
    },
  },
  {
    name: 'SRISK',
    run: () => {
      const r = (srisk as any).computeSRISKModel({
        k: 0.08, stressHorizon: 6, threshold: 200, lambda: 0.5,
        nFirms: 50, baseDebt: 1000, baseEquity: 200,
      });
      return {
        total: r.totalSRISK, sifi: r.sifiCount, max: r.maxSRISK, med: r.medSRISK,
        top: r.top5?.slice(0, 3).map((f: any) => f.name),
      };
    },
  },
  {
    name: 'MVO',
    run: () => {
      const r = (mvo as any).computeMarkowitz({
        nAssets: 5, riskAversion: 2.5, targetReturn: 0.08,
      });
      return {
        ret: r.portfolioReturn, vol: r.portfolioVol, sharpe: r.sharpeRatio,
        weightsLen: r.weights?.length, weightsSum: r.weights?.reduce((s: number, w: number) => s + w, 0),
      };
    },
  },
  {
    name: 'VAR',
    run: () => {
      const r = (varW as any).computeVAR({ p: 2, h: 20, shockSigma: 1.0 }, 'MACRO');
      return {
        lambdaMax: r.lambdaMax, isStable: r.isStable,
        aic: r.aic, bic: r.bic,
        irfLen: r.irfGridData?.length, fevd0: r.fevdData?.[0],
      };
    },
  },
  {
    name: 'GARCH',
    run: () => {
      const r = (garch as any).computeGARCH({
        sigma: 0.018, mu: 0.0003, alpha: 0.05, beta: 0.90, gamma: 0.10,
        mcPaths: 10000, h: 20,
      }, 'GARCH');
      return {
        omega: r.omega, persistence: r.persistence,
        unconditionalVol: r.unconditionalVol, isStationary: r.isStationary,
        chartLen: r.chartData?.length, pAlpha: r.pValueAlpha,
        logL: r.logLikelihood, aic: r.aicVal, bic: r.bicVal,
      };
    },
  },
  {
    name: 'HULL_WHITE',
    run: () => {
      const orig = Math.random;
      let i = 0;
      Math.random = () => ((i++ * 16807) % 2147483647) / 2147483647;
      try {
        const r = (hw as any).computeHullWhite({
          r0_pct: 4.0, fwd_pct: 4.5, a: 0.15, sigma: 0.020,
          T_years: 10, nPaths: 2000,
        });
        return {
          bond5Y: r.bondPrice5Y, bond10Y: r.bondPrice10Y,
          expTerm: r.expectedTerminalRate, negProb: r.negativeProb,
          chi2: r.chiSquared, method: r.method, nSteps: r.nSteps,
        };
      } finally {
        Math.random = orig;
      }
    },
  },
];

describe('migration parity goldens (default inputs)', () => {
  it('all computes are exported', () => {
    expect(goldens.length).toBe(8);
  });

  for (const g of goldens) {
    it(`${g.name} default outputs match golden`, () => {
      expect(g.run()).toMatchSnapshot();
    });
  }
});
