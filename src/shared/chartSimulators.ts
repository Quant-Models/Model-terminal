// ============================================================================
// Chart Simulation Engine — Domain-specific mock data generators
// Produces ECharts option configs for the AnalyticsPanel
// ============================================================================

import type { ChartCategory } from './types/models';

// Seeded pseudo-random for consistent demo data
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Cumulative normal approximation
function cumulativeNormal(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX / 2);
  return 0.5 * (1.0 + sign * y);
}

const CHART_COLORS = {
  teal: '#00f0ff',
  green: '#10b981',
  blue: '#3b82f6',
  purple: '#8b5cf6',
  amber: '#f59e0b',
  rose: '#f43f5e',
  cyan: '#06b6d4',
  white: '#e8eaed',
  muted: '#545e70',
  grid: '#1e2a42',
  bg: 'transparent',
};

const BASE_CHART_CONFIG = {
  backgroundColor: CHART_COLORS.bg,
  textStyle: { fontFamily: "'JetBrains Mono', monospace", color: CHART_COLORS.muted },
  grid: { left: '6%', right: '4%', bottom: '12%', top: '14%', containLabel: true },
};

// ============================================================================
// Time-Series / ML Charts
// ============================================================================
export function generateTimeSeriesChart(modelName: string, params: Record<string, number>): any {
  const rand = seededRandom(modelName.length * 137 + 42);
  const days = 120;
  const forecastStart = 90;
  const sigma = params.volatility || 0.018;
  const mu = params.drift || 0.0003;

  // Generate historical price path (GBM)
  const prices: number[] = [100];
  for (let i = 1; i < days; i++) {
    const z = (rand() + rand() + rand() - 1.5) * 2; // approximate normal
    prices.push(prices[i - 1] * Math.exp((mu - sigma * sigma / 2) + sigma * z));
  }

  // Forecast with confidence bands
  const forecast: (number | null)[] = Array(forecastStart).fill(null);
  const upper: (number | null)[] = Array(forecastStart).fill(null);
  const lower: (number | null)[] = Array(forecastStart).fill(null);
  let lastPrice = prices[forecastStart - 1];
  for (let i = forecastStart; i < days; i++) {
    const t = (i - forecastStart) / 252;
    const drift = lastPrice * Math.exp(mu * (i - forecastStart));
    const band = lastPrice * sigma * Math.sqrt(t + 0.01) * 2.5;
    forecast.push(drift);
    upper.push(drift + band);
    lower.push(drift - band);
  }

  const categories = Array.from({ length: days }, (_, i) => `Day ${i + 1}`);

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
    },
    legend: {
      data: ['Historical', 'Predicted', 'Upper 95%', 'Lower 95%'],
      textStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      top: 0,
    },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, interval: 19 },
      axisLine: { lineStyle: { color: CHART_COLORS.grid } },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: '${value}' },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    series: [
      {
        name: 'Historical',
        type: 'line',
        data: prices.map((p, i) => i < forecastStart ? +p.toFixed(2) : null),
        itemStyle: { color: CHART_COLORS.blue },
        lineStyle: { width: 2 },
        symbol: 'none',
        smooth: true,
      },
      {
        name: 'Predicted',
        type: 'line',
        data: forecast.map(v => v !== null ? +v.toFixed(2) : null),
        itemStyle: { color: CHART_COLORS.teal },
        lineStyle: { width: 2.5, type: 'dashed' },
        symbol: 'none',
        smooth: true,
      },
      {
        name: 'Upper 95%',
        type: 'line',
        data: upper.map(v => v !== null ? +v.toFixed(2) : null),
        itemStyle: { color: CHART_COLORS.green },
        lineStyle: { width: 1, type: 'dotted', opacity: 0.5 },
        symbol: 'none',
        smooth: true,
        areaStyle: { opacity: 0 },
      },
      {
        name: 'Lower 95%',
        type: 'line',
        data: lower.map(v => v !== null ? +v.toFixed(2) : null),
        itemStyle: { color: CHART_COLORS.green },
        lineStyle: { width: 1, type: 'dotted', opacity: 0.5 },
        symbol: 'none',
        smooth: true,
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(16, 185, 129, 0.08)' },
              { offset: 1, color: 'rgba(16, 185, 129, 0.02)' },
            ],
          },
        },
      },
    ],
  };
}

// ============================================================================
// Volatility / Options Charts
// ============================================================================
export function generateVolatilityChart(modelName: string, params: Record<string, number>): any {
  const rand = seededRandom(modelName.length * 97 + 7);
  const strikes = Array.from({ length: 21 }, (_, i) => 80 + i * 2);
  const atmVol = params.volatility || 0.25;
  const skew = params.skew || -0.12;

  // Generate vol smile
  const ivs = strikes.map(K => {
    const moneyness = (K - 100) / 100;
    const vol = atmVol + skew * moneyness + 0.08 * moneyness * moneyness + (rand() - 0.5) * 0.005;
    return Math.max(0.05, vol);
  });

  // Generate delta curve
  const deltas = strikes.map((K, i) => {
    const d1 = (Math.log(100 / K) + (0.05 + ivs[i] * ivs[i] / 2) * 1) / (ivs[i] * Math.sqrt(1));
    return cumulativeNormal(d1);
  });

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
    },
    legend: {
      data: ['Implied Volatility', 'Delta (Δ)'],
      textStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      top: 0,
    },
    xAxis: {
      type: 'category',
      name: 'Strike Price',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      data: strikes.map(K => `$${K}`),
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, interval: 3 },
      axisLine: { lineStyle: { color: CHART_COLORS.grid } },
    },
    yAxis: [
      {
        type: 'value',
        name: 'Implied Vol',
        nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
        axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: (v: number) => (v * 100).toFixed(0) + '%' },
        splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
      },
      {
        type: 'value',
        name: 'Delta',
        nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
        axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: (v: number) => v.toFixed(2) },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: 'Implied Volatility',
        type: 'line',
        data: ivs.map(v => +v.toFixed(4)),
        itemStyle: { color: CHART_COLORS.amber },
        lineStyle: { width: 3 },
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(245, 158, 11, 0.15)' },
              { offset: 1, color: 'rgba(245, 158, 11, 0.01)' },
            ],
          },
        },
      },
      {
        name: 'Delta (Δ)',
        type: 'line',
        yAxisIndex: 1,
        data: deltas.map(d => +d.toFixed(4)),
        itemStyle: { color: CHART_COLORS.teal },
        lineStyle: { width: 2, type: 'dashed' },
        smooth: true,
        symbol: 'none',
      },
    ],
  };
}

// ============================================================================
// Portfolio Charts
// ============================================================================
export function generatePortfolioChart(modelName: string, params: Record<string, number>): any {
  const rand = seededRandom(modelName.length * 53 + 19);

  // Efficient frontier
  const frontierPoints = 30;
  const points: number[][] = [];
  for (let i = 0; i < frontierPoints; i++) {
    const risk = 0.05 + i * 0.012;
    const returnVal = 0.03 + 0.4 * risk - 0.8 * risk * risk + (rand() - 0.5) * 0.004;
    points.push([+(risk * 100).toFixed(2), +(returnVal * 100).toFixed(2)]);
  }

  // Random portfolios (scatter)
  const randomPortfolios: number[][] = [];
  for (let i = 0; i < 80; i++) {
    const risk = 0.05 + rand() * 0.35;
    const returnVal = 0.02 + 0.35 * risk - 0.7 * risk * risk + (rand() - 0.5) * 0.05;
    randomPortfolios.push([+(risk * 100).toFixed(2), +(returnVal * 100).toFixed(2)]);
  }

  // Optimal portfolio
  const optIdx = Math.floor(frontierPoints * 0.6);
  const optPoint = points[optIdx];

  // Asset weight pie data
  const assets = ['US Equities', 'Intl Equities', 'Bonds', 'Commodities', 'Real Estate', 'Cash'];
  const weights = [0.32, 0.22, 0.20, 0.12, 0.09, 0.05];
  const colors = [CHART_COLORS.blue, CHART_COLORS.teal, CHART_COLORS.green, CHART_COLORS.amber, CHART_COLORS.purple, CHART_COLORS.muted];

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'item',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
    },
    legend: {
      data: ['Efficient Frontier', 'Feasible Set', 'Optimal Portfolio'],
      textStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      top: 0,
    },
    xAxis: {
      type: 'value',
      name: 'Risk (σ %)',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: '{value}%' },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    yAxis: {
      type: 'value',
      name: 'Return (%)',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: '{value}%' },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    series: [
      {
        name: 'Feasible Set',
        type: 'scatter',
        data: randomPortfolios,
        itemStyle: { color: 'rgba(139, 92, 246, 0.25)' },
        symbolSize: 5,
      },
      {
        name: 'Efficient Frontier',
        type: 'line',
        data: points,
        itemStyle: { color: CHART_COLORS.teal },
        lineStyle: { width: 3 },
        smooth: true,
        symbol: 'none',
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0, 240, 255, 0.1)' },
              { offset: 1, color: 'rgba(0, 240, 255, 0.01)' },
            ],
          },
        },
      },
      {
        name: 'Optimal Portfolio',
        type: 'scatter',
        data: [optPoint],
        itemStyle: { color: CHART_COLORS.green, borderColor: '#fff', borderWidth: 2 },
        symbolSize: 16,
        symbol: 'diamond',
      },
    ],
  };
}

export function generatePortfolioWeightsChart(modelName: string): any {
  const assets = ['US Equities', 'Intl Equities', 'Fixed Income', 'Commodities', 'Real Estate', 'Alternatives'];
  const weights = [32, 22, 20, 12, 9, 5];
  const colors = [CHART_COLORS.blue, CHART_COLORS.teal, CHART_COLORS.green, CHART_COLORS.amber, CHART_COLORS.purple, CHART_COLORS.rose];

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'item',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
      formatter: '{b}: {c}%',
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '55%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#0a0f1d',
          borderWidth: 3,
        },
        label: {
          show: true,
          color: CHART_COLORS.white,
          fontSize: 10,
          fontFamily: "'JetBrains Mono', monospace",
          formatter: '{b}\n{c}%',
        },
        labelLine: { lineStyle: { color: CHART_COLORS.grid } },
        data: assets.map((name, i) => ({
          value: weights[i],
          name,
          itemStyle: { color: colors[i] },
        })),
      },
    ],
  };
}

// ============================================================================
// Microstructure Charts
// ============================================================================
export function generateMicrostructureChart(modelName: string, params: Record<string, number>): any {
  const rand = seededRandom(modelName.length * 71 + 31);

  // LOB depth step chart
  const bidLevels = 15;
  const askLevels = 15;
  const midPrice = 100;
  const spread = 0.05;

  const bids: number[][] = [];
  const asks: number[][] = [];
  let cumBid = 0;
  let cumAsk = 0;

  for (let i = bidLevels; i >= 1; i--) {
    const price = midPrice - spread / 2 - i * 0.02;
    cumBid += Math.floor(50 + rand() * 200);
    bids.push([+price.toFixed(2), cumBid]);
  }
  for (let i = 1; i <= askLevels; i++) {
    const price = midPrice + spread / 2 + i * 0.02;
    cumAsk += Math.floor(50 + rand() * 200);
    asks.push([+price.toFixed(2), cumAsk]);
  }

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
      formatter: (params: any) => {
        if (!params || !params[0]) return '';
        return `Price: $${params[0].value[0]}<br/>Depth: ${params[0].value[1]} lots`;
      },
    },
    legend: {
      data: ['Bid Depth', 'Ask Depth'],
      textStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      top: 0,
    },
    xAxis: {
      type: 'value',
      name: 'Price Level',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: '${value}' },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    yAxis: {
      type: 'value',
      name: 'Cumulative Depth',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9 },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    series: [
      {
        name: 'Bid Depth',
        type: 'line',
        step: 'end',
        data: bids,
        itemStyle: { color: CHART_COLORS.green },
        lineStyle: { width: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(16, 185, 129, 0.2)' },
              { offset: 1, color: 'rgba(16, 185, 129, 0.02)' },
            ],
          },
        },
        symbol: 'none',
      },
      {
        name: 'Ask Depth',
        type: 'line',
        step: 'start',
        data: asks,
        itemStyle: { color: CHART_COLORS.rose },
        lineStyle: { width: 2 },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(244, 63, 94, 0.2)' },
              { offset: 1, color: 'rgba(244, 63, 94, 0.02)' },
            ],
          },
        },
        symbol: 'none',
      },
    ],
  };
}

// ============================================================================
// Factor Model Charts
// ============================================================================
export function generateFactorChart(modelName: string, params: Record<string, number>): any {
  const rand = seededRandom(modelName.length * 113 + 23);

  // Security Market Line
  const betas = Array.from({ length: 30 }, (_, i) => +(i * 0.08).toFixed(2));
  const rf = params.riskFreeRate || 0.04;
  const erp = params.equityRiskPremium || 0.06;

  const smlLine = betas.map(b => [b, +((rf + b * erp) * 100).toFixed(2)]);

  // Scatter of assets around the SML
  const assets: number[][] = [];
  for (let i = 0; i < 25; i++) {
    const beta = 0.3 + rand() * 1.8;
    const expected = rf + beta * erp;
    const actual = expected + (rand() - 0.5) * 0.06; // alpha dispersion
    assets.push([+beta.toFixed(2), +(actual * 100).toFixed(2)]);
  }

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'item',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
    },
    legend: {
      data: ['Security Market Line', 'Assets'],
      textStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      top: 0,
    },
    xAxis: {
      type: 'value',
      name: 'Beta (β)',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9 },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    yAxis: {
      type: 'value',
      name: 'Expected Return (%)',
      nameTextStyle: { color: CHART_COLORS.muted, fontSize: 10 },
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9, formatter: '{value}%' },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    series: [
      {
        name: 'Security Market Line',
        type: 'line',
        data: smlLine,
        itemStyle: { color: CHART_COLORS.teal },
        lineStyle: { width: 2.5 },
        symbol: 'none',
        smooth: false,
      },
      {
        name: 'Assets',
        type: 'scatter',
        data: assets,
        itemStyle: {
          color: (p: any) => {
            const smlReturn = (rf + p.value[0] * erp) * 100;
            return p.value[1] > smlReturn ? CHART_COLORS.green : CHART_COLORS.rose;
          },
        },
        symbolSize: 10,
      },
    ],
  };
}

// ============================================================================
// Exotic / Antigravity Chart
// ============================================================================
function generateExoticChart(modelName: string): any {
  const rand = seededRandom(424242);
  const points = 200;
  const data: number[][] = [];

  for (let i = 0; i < points; i++) {
    const t = i / points * Math.PI * 4;
    const r = 50 + 30 * Math.sin(t * 0.7) + 20 * Math.cos(t * 1.3) + (rand() - 0.5) * 15;
    const x = r * Math.cos(t);
    const y = r * Math.sin(t);
    data.push([+x.toFixed(2), +y.toFixed(2)]);
  }

  return {
    ...BASE_CHART_CONFIG,
    tooltip: {
      trigger: 'item',
      backgroundColor: '#121829',
      borderColor: '#1e2a42',
      textStyle: { color: '#e8eaed', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 },
    },
    xAxis: {
      type: 'value',
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9 },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: CHART_COLORS.muted, fontSize: 9 },
      splitLine: { lineStyle: { color: CHART_COLORS.grid, type: 'dashed' } },
    },
    series: [
      {
        type: 'line',
        data,
        smooth: true,
        symbol: 'none',
        lineStyle: {
          width: 2,
          color: {
            type: 'linear', x: 0, y: 0, x2: 1, y2: 1,
            colorStops: [
              { offset: 0, color: CHART_COLORS.rose },
              { offset: 0.5, color: CHART_COLORS.teal },
              { offset: 1, color: CHART_COLORS.purple },
            ],
          },
        },
      },
    ],
  };
}

// ============================================================================
// Master Router
// ============================================================================
export function getChartForModel(
  chartCategory: ChartCategory,
  modelName: string,
  params: Record<string, number> = {}
): { primary: any; secondary?: any } {
  switch (chartCategory) {
    case 'time-series':
      return { primary: generateTimeSeriesChart(modelName, params) };
    case 'volatility-options':
      return { primary: generateVolatilityChart(modelName, params) };
    case 'portfolio':
      return {
        primary: generatePortfolioChart(modelName, params),
        secondary: generatePortfolioWeightsChart(modelName),
      };
    case 'microstructure':
      return { primary: generateMicrostructureChart(modelName, params) };
    case 'factor-model':
      return { primary: generateFactorChart(modelName, params) };
    case 'exotic':
      return { primary: generateExoticChart(modelName) };
    case 'fixed-income':
      return { primary: generateTimeSeriesChart(modelName, params) };
    case 'defi':
      return { primary: generateMicrostructureChart(modelName, params) };
    case 'commodities':
      return { primary: generateTimeSeriesChart(modelName, params) };
    case 'climate':
      return { primary: generatePortfolioChart(modelName, params) };
    default:
      return { primary: generateTimeSeriesChart(modelName, params) };
  }
}
