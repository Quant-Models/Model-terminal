// ============================================================================
// All concrete runners, grouped by desk. Imported by the registry barrel so
// the full executable model set is registered at module load time.
// ============================================================================

import type { ModelRunner } from '../types';
import { optionRunners } from './options';
import { portfolioRunners } from './portfolio';
import { valuationRunners } from './valuation';
import { econometricsRunners } from './econometrics';
import { fixedIncomeRunners } from './fixedIncome';
import { microstructureRunners } from './microstructure';
import { defiRunners } from './defi';
import { mlRunners } from './ml';

export const allModelRunners: ModelRunner[] = [
  ...optionRunners,
  ...portfolioRunners,
  ...valuationRunners,
  ...econometricsRunners,
  ...fixedIncomeRunners,
  ...microstructureRunners,
  ...defiRunners,
  ...mlRunners,
];
