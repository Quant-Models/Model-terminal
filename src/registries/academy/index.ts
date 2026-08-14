// ============================================================================
// Academy Dossiers (barrel)
// Canonical registry of learning dossiers, composed from domain group files.
// Grouped slices: options-academy, risk-academy, portfolio-academy,
// ml-academy, econometrics-academy, microstructure-academy, defi-academy,
// commodities-academy. Back-compat shim at src/shared/academy/index.ts.
// ============================================================================

import type { FinancialDomain } from '../../shared/types/newModels';
import { OPTIONS_ACADEMY } from './options-academy';
import { RISK_ACADEMY } from './risk-academy';
import { PORTFOLIO_ACADEMY } from './portfolio-academy';
import { ML_ACADEMY } from './ml-academy';
import { ECONOMETRICS_ACADEMY } from './econometrics-academy';
import { MICROSTRUCTURE_ACADEMY } from './microstructure-academy';
import { DEFI_ACADEMY } from './defi-academy';
import { COMMODITIES_ACADEMY } from './commodities-academy';

export interface DossierFailureMode {
  condition: string;
  consequence: string;
  mitigation: string;
}

export interface InputOutputSpec {
  input: string;
  output: string;
}

export interface AcademyDossier {
  id: string;
  name: string;
  domain: FinancialDomain;
  domainColor: string;
  theoreticalContext: string;
  baselineAssumptions: string[];
  mathematicalFoundation: string[];
  implementationCode: string;
  inputOutputSpec: InputOutputSpec[];
  failureModes: DossierFailureMode[];
}

export const ACADEMY_DATA: Record<string, AcademyDossier> = {
  ...OPTIONS_ACADEMY,
  ...RISK_ACADEMY,
  ...PORTFOLIO_ACADEMY,
  ...ML_ACADEMY,
  ...ECONOMETRICS_ACADEMY,
  ...MICROSTRUCTURE_ACADEMY,
  ...DEFI_ACADEMY,
  ...COMMODITIES_ACADEMY,
};

export default ACADEMY_DATA;
