// ============================================================================
// Portfolio Types — Canonical schema for multi-asset portfolios
// ============================================================================

export interface PortfolioHolding {
  id: string;
  portfolioId: string;
  symbol: string;
  name: string;
  assetClass: string;
  quantity: number;
  avgCostBasis: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  weight: number;
  addedAt: string;
  updatedAt: string;
}

export interface Portfolio {
  id: string;
  userId: string;
  name: string;
  description?: string;
  totalValue: number;
  totalCostBasis: number;
  totalPnl: number;
  totalPnlPct: number;
  holdings: PortfolioHolding[];
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioMetrics {
  portfolioId: string;
  totalValue: number;
  totalReturn: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  maxDrawdown: number | null;
  var95: number | null;
  cvar95: number | null;
  beta: number | null;
  alpha: number | null;
  volatility: number | null;
  correlationMatrix: Record<string, Record<string, number>> | null;
  assetAllocation: Record<string, number>;
  computedAt: string;
}

export interface CreatePortfolioRequest {
  name: string;
  description?: string;
}

export interface AddHoldingRequest {
  symbol: string;
  name: string;
  assetClass: string;
  quantity: number;
  avgCostBasis: number;
  currentPrice?: number;
}
