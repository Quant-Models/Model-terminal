import type { FinancialDomain, FinancialModel } from '../shared/types/models';

export interface ModelResult {
  primary?: number;
  label?: string;
  unit?: string;
  sensitivity?: 'high' | 'medium' | 'low';
  confidence_intervals?: { upper_bound: number; lower_bound: number };
  narrative?: string;
  modelType?: string;
  status?: string;
  [key: string]: unknown;
}
