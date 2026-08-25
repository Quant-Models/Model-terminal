import type { FinancialDomain } from '../../shared/types/newModels';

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
