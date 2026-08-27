// ============================================================================
// Sample Data — 8 template CSVs for testing import formatting
//
// Generated as strings at runtime — no static asset files needed.
// ============================================================================

import type { DatasetSchemaId } from '../../types/datasets';

export const SAMPLE_TEMPLATES: Record<DatasetSchemaId, string> = {
  prices: `Date,Ticker,Close
2024-01-02,AAPL,185.60
2024-01-02,MSFT,373.43
2024-01-02,GOOGL,140.25
2024-01-03,AAPL,183.25
2024-01-03,MSFT,367.58
2024-01-03,GOOGL,139.38
2024-01-04,AAPL,182.01
2024-01-04,MSFT,371.30
2024-01-04,GOOGL,141.80`,

  weights: `Ticker,Weight
AAPL,0.35
MSFT,0.25
GOOGL,0.20
AMZN,0.15
TSLA,0.05`,

  covariance: `,Equities,Bonds,Gold,Real Estate
Equities,0.04,0.006,-0.02,0.025
Bonds,0.006,0.008,0.01,0.005
Gold,-0.02,0.01,0.06,-0.005
Real Estate,0.025,0.005,-0.005,0.035`,

  options: `Underlying,Strike,Expiration,Type,Bid,Ask,IV,Delta,Gamma,Vega,Theta
AAPL,170,2024-06-21,CALL,16.50,16.80,0.28,0.72,0.025,0.35,-0.045
AAPL,175,2024-06-21,CALL,12.30,12.60,0.27,0.65,0.028,0.32,-0.048
AAPL,180,2024-06-21,CALL,8.40,8.70,0.26,0.57,0.030,0.28,-0.050
AAPL,185,2024-06-21,CALL,5.10,5.40,0.25,0.48,0.031,0.24,-0.052
AAPL,190,2024-06-21,CALL,2.60,2.90,0.25,0.38,0.029,0.19,-0.050
AAPL,170,2024-06-21,PUT,1.00,1.30,0.29,-0.28,0.025,0.35,-0.040
AAPL,175,2024-06-21,PUT,2.80,3.10,0.28,-0.35,0.028,0.32,-0.043
AAPL,180,2024-06-21,PUT,5.90,6.20,0.27,-0.43,0.030,0.28,-0.045
AAPL,185,2024-06-21,PUT,10.00,10.30,0.26,-0.52,0.031,0.24,-0.047
AAPL,190,2024-06-21,PUT,15.40,15.70,0.25,-0.62,0.029,0.19,-0.045`,

  yield_curve: `Tenor,Rate
3M,5.25
6M,5.35
1Y,5.10
2Y,4.85
3Y,4.65
5Y,4.50
7Y,4.55
10Y,4.60
20Y,4.90
30Y,4.75`,

  transactions: `Date,Ticker,Side,Quantity,Price,Fee
2024-01-02,AAPL,BUY,100,185.60,4.95
2024-01-02,MSFT,BUY,50,373.43,4.95
2024-01-05,AAPL,SELL,25,188.50,4.95
2024-01-08,MSFT,BUY,25,369.20,4.95
2024-01-10,GOOGL,BUY,75,140.25,4.95
2024-01-12,AAPL,BUY,50,182.01,4.95`,

  order_book: `Side,Price,Size,Level
BID,185.55,500,1
BID,185.50,1200,2
BID,185.45,800,3
ASK,185.60,600,1
ASK,185.65,1500,2
ASK,185.70,900,3`,

  portfolio_weights: `Ticker,Weight
AAPL,0.30
MSFT,0.25
GOOGL,0.20
AMZN,0.15
META,0.05
NVDA,0.05`,
};

export function downloadSample(schema: DatasetSchemaId): void {
  const csv = SAMPLE_TEMPLATES[schema];
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sample_${schema}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

export const SCHEMA_LABELS: Record<DatasetSchemaId, string> = {
  prices: 'Asset Prices & Returns',
  weights: 'Portfolio Weights',
  covariance: 'Covariance Matrix',
  options: 'Option Chain',
  yield_curve: 'Yield Curve',
  transactions: 'Transaction History',
  order_book: 'Order Book Snapshot',
  portfolio_weights: 'Portfolio Weights',
};
