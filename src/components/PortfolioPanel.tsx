// ============================================================================
// PortfolioPanel — Frontend portfolio management component
// ============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, BarChart3, X } from 'lucide-react';

interface Holding {
  id: string;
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
}

interface Portfolio {
  id: string;
  name: string;
  description: string;
  holdings: Holding[];
  totalValue: number;
  totalCostBasis: number;
  totalPnl: number;
  totalPnlPct: number;
  createdAt: string;
  updatedAt: string;
}

interface PortfolioMetrics {
  totalValue: number;
  totalReturn: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  maxDrawdown: number | null;
  var95: number | null;
  cvar95: number | null;
  volatility: number | null;
  assetAllocation: Record<string, number>;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('mt_auth');
  const parsed = token ? JSON.parse(token) : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(parsed?.token ? { Authorization: `Bearer ${parsed.token}` } : {}),
      ...options?.headers,
    },
  });
  const body = await res.json();
  if (!body.ok) throw new Error(body.error);
  return body.data;
}

export const PortfolioPanel: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<PortfolioMetrics | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [showAddHolding, setShowAddHolding] = useState(false);
  const [holdingForm, setHoldingForm] = useState({ symbol: '', name: '', quantity: '', avgCostBasis: '', assetClass: 'stock' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPortfolios = useCallback(async () => {
    try {
      const data = await apiFetch<Portfolio[]>('/portfolios');
      setPortfolios(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => { if (isOpen) loadPortfolios(); }, [isOpen, loadPortfolios]);

  const loadMetrics = useCallback(async (id: string) => {
    try {
      const data = await apiFetch<PortfolioMetrics>(`/portfolios/${id}/metrics`);
      setMetrics(data);
    } catch { /* noop */ }
  }, []);

  useEffect(() => {
    if (selectedId) loadMetrics(selectedId);
  }, [selectedId, loadMetrics]);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      const portfolio = await apiFetch<Portfolio>('/portfolios', {
        method: 'POST',
        body: JSON.stringify({ name: newName }),
      });
      setPortfolios((prev) => [portfolio, ...prev]);
      setSelectedId(portfolio.id);
      setShowNewForm(false);
      setNewName('');
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  };

  const handleAddHolding = async () => {
    if (!selectedId || !holdingForm.symbol || !holdingForm.quantity || !holdingForm.avgCostBasis) return;
    setLoading(true);
    try {
      await apiFetch(`/portfolios/${selectedId}/holdings`, {
        method: 'POST',
        body: JSON.stringify({
          symbol: holdingForm.symbol.toUpperCase(),
          name: holdingForm.name || holdingForm.symbol,
          assetClass: holdingForm.assetClass,
          quantity: parseFloat(holdingForm.quantity),
          avgCostBasis: parseFloat(holdingForm.avgCostBasis),
        }),
      });
      await loadPortfolios();
      await loadMetrics(selectedId);
      setShowAddHolding(false);
      setHoldingForm({ symbol: '', name: '', quantity: '', avgCostBasis: '', assetClass: 'stock' });
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  };

  const handleDeleteHolding = async (holdingId: string) => {
    if (!selectedId) return;
    try {
      await apiFetch(`/portfolios/${selectedId}/holdings/${holdingId}`, { method: 'DELETE' });
      await loadPortfolios();
      await loadMetrics(selectedId);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const selected = portfolios.find((p) => p.id === selectedId);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[#0a0b0d] border border-white/10 w-full max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <div className="flex items-center gap-2">
            <BarChart3 size={14} className="text-cyan-400" />
            <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">Portfolio Manager</span>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white"><X size={14} /></button>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Sidebar — portfolio list */}
          <div className="w-48 border-r border-white/5 flex flex-col overflow-y-auto">
            <div className="p-2 border-b border-white/5">
              <button
                onClick={() => setShowNewForm(true)}
                className="w-full flex items-center justify-center gap-1 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border border-cyan-400/20 text-cyan-400 hover:bg-cyan-400/5"
              >
                <Plus size={10} /> New Portfolio
              </button>
            </div>
            {portfolios.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left px-3 py-2 text-xs font-mono border-b border-white/5 transition-colors ${
                  selectedId === p.id ? 'bg-cyan-400/5 text-cyan-400' : 'text-white/50 hover:bg-white/5'
                }`}
              >
                <div className="font-bold truncate">{p.name}</div>
                <div className="text-[9px] text-white/25 mt-0.5">{p.holdings?.length ?? 0} holdings</div>
              </button>
            ))}
          </div>

          {/* Main content */}
          <div className="flex-1 overflow-y-auto p-4">
            {!selectedId && !showNewForm && (
              <div className="text-center text-xs font-mono text-white/20 py-12">
                Select or create a portfolio
              </div>
            )}

            {showNewForm && (
              <div className="border border-white/10 p-4 mb-4">
                <div className="text-[10px] font-mono font-bold text-white/40 uppercase tracking-wider mb-3">New Portfolio</div>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Portfolio name"
                  className="w-full bg-transparent border border-white/10 text-xs font-mono text-white px-3 py-2 mb-3 outline-none focus:border-cyan-400/30"
                />
                <div className="flex gap-2">
                  <button onClick={handleCreate} disabled={loading}
                    className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 disabled:opacity-30">
                    Create
                  </button>
                  <button onClick={() => setShowNewForm(false)}
                    className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {selected && (
              <>
                {/* Portfolio header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-sm font-mono font-bold text-white">{selected.name}</div>
                    <div className="text-[10px] font-mono text-white/30">{selected.holdings?.length ?? 0} holdings</div>
                  </div>
                  <button
                    onClick={() => setShowAddHolding(true)}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-emerald-400/20 text-emerald-400 hover:bg-emerald-400/5"
                  >
                    <Plus size={10} /> Add Holding
                  </button>
                </div>

                {/* Metrics */}
                {metrics && (
                  <div className="grid grid-cols-4 gap-2 mb-4">
                    <div className="border border-white/5 p-2 text-center">
                      <div className="text-[9px] font-mono text-white/30 uppercase">Value</div>
                      <div className="text-xs font-mono font-bold text-white">${metrics.totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                    </div>
                    <div className="border border-white/5 p-2 text-center">
                      <div className="text-[9px] font-mono text-white/30 uppercase">Return</div>
                      <div className={`text-xs font-mono font-bold ${metrics.totalReturn >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {metrics.totalReturn >= 0 ? '+' : ''}{(metrics.totalReturn * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div className="border border-white/5 p-2 text-center">
                      <div className="text-[9px] font-mono text-white/30 uppercase">Sharpe</div>
                      <div className="text-xs font-mono font-bold text-white">{metrics.sharpeRatio?.toFixed(2) ?? '—'}</div>
                    </div>
                    <div className="border border-white/5 p-2 text-center">
                      <div className="text-[9px] font-mono text-white/30 uppercase">Max DD</div>
                      <div className="text-xs font-mono font-bold text-red-400">{metrics.maxDrawdown != null ? `${(metrics.maxDrawdown * 100).toFixed(1)}%` : '—'}</div>
                    </div>
                  </div>
                )}

                {/* Add holding form */}
                {showAddHolding && (
                  <div className="border border-emerald-400/20 p-3 mb-4 bg-emerald-400/[0.02]">
                    <div className="text-[10px] font-mono font-bold text-emerald-400/60 uppercase tracking-wider mb-2">Add Holding</div>
                    <div className="grid grid-cols-2 gap-2 mb-2">
                      <input type="text" placeholder="Symbol (e.g. AAPL)" value={holdingForm.symbol}
                        onChange={(e) => setHoldingForm({ ...holdingForm, symbol: e.target.value })}
                        className="bg-transparent border border-white/10 text-xs font-mono text-white px-2 py-1.5 outline-none focus:border-emerald-400/30" />
                      <input type="text" placeholder="Name" value={holdingForm.name}
                        onChange={(e) => setHoldingForm({ ...holdingForm, name: e.target.value })}
                        className="bg-transparent border border-white/10 text-xs font-mono text-white px-2 py-1.5 outline-none focus:border-emerald-400/30" />
                      <input type="number" placeholder="Quantity" value={holdingForm.quantity}
                        onChange={(e) => setHoldingForm({ ...holdingForm, quantity: e.target.value })}
                        className="bg-transparent border border-white/10 text-xs font-mono text-white px-2 py-1.5 outline-none focus:border-emerald-400/30" />
                      <input type="number" placeholder="Avg Cost Basis" value={holdingForm.avgCostBasis}
                        onChange={(e) => setHoldingForm({ ...holdingForm, avgCostBasis: e.target.value })}
                        className="bg-transparent border border-white/10 text-xs font-mono text-white px-2 py-1.5 outline-none focus:border-emerald-400/30" />
                    </div>
                    <select value={holdingForm.assetClass}
                      onChange={(e) => setHoldingForm({ ...holdingForm, assetClass: e.target.value })}
                      className="bg-transparent border border-white/10 text-xs font-mono text-white px-2 py-1.5 mb-2 w-full outline-none">
                      <option value="stock">Stock</option>
                      <option value="index">Index</option>
                      <option value="etf">ETF</option>
                      <option value="crypto">Crypto</option>
                      <option value="commodity">Commodity</option>
                      <option value="bond">Bond</option>
                    </select>
                    <div className="flex gap-2">
                      <button onClick={handleAddHolding} disabled={loading}
                        className="px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 disabled:opacity-30">
                        Add
                      </button>
                      <button onClick={() => setShowAddHolding(false)}
                        className="px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/10 text-white/40">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Holdings table */}
                <div className="border border-white/5 overflow-x-auto">
                  <table className="w-full text-xs font-mono">
                    <thead>
                      <tr className="border-b border-white/5 text-[9px] text-white/30 uppercase tracking-wider">
                        <th className="px-2 py-1.5 text-left">Symbol</th>
                        <th className="px-2 py-1.5 text-right">Qty</th>
                        <th className="px-2 py-1.5 text-right">Cost</th>
                        <th className="px-2 py-1.5 text-right">Price</th>
                        <th className="px-2 py-1.5 text-right">P&L</th>
                        <th className="px-2 py-1.5 text-right">Weight</th>
                        <th className="px-2 py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selected.holdings ?? []).map((h) => (
                        <tr key={h.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                          <td className="px-2 py-1.5">
                            <div className="font-bold text-white">{h.symbol}</div>
                            <div className="text-[9px] text-white/20">{h.name}</div>
                          </td>
                          <td className="px-2 py-1.5 text-right text-white/60">{h.quantity}</td>
                          <td className="px-2 py-1.5 text-right text-white/40">${h.avgCostBasis.toFixed(2)}</td>
                          <td className="px-2 py-1.5 text-right text-white/60">${h.currentPrice.toFixed(2)}</td>
                          <td className={`px-2 py-1.5 text-right ${h.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {h.unrealizedPnl >= 0 ? '+' : ''}{h.unrealizedPnlPct.toFixed(2)}%
                          </td>
                          <td className="px-2 py-1.5 text-right text-white/40">{(h.weight * 100).toFixed(1)}%</td>
                          <td className="px-2 py-1.5 text-right">
                            <button onClick={() => handleDeleteHolding(h.id)} className="text-white/20 hover:text-red-400">
                              <Trash2 size={10} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {error && (
              <div className="text-[10px] font-mono text-red-400 mt-2">{error}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
