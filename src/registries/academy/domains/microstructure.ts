// ============================================================================
// MICROSTRUCTURE_ACADEMY - per-domain academy dossiers.
// Loaded on demand through ../loaders (dynamic import); never imported
// statically by application code.
// ============================================================================

import type { AcademyDossier } from '../types';
import almgrenChriss from '../microstructure/almgren-chriss';
import asymmetricAmihud from '../microstructure/asymmetric-amihud';
import glostenMilgrom from '../microstructure/glosten-milgrom';
import implementationShortfall from '../microstructure/implementation-shortfall';
import kyleLambda from '../microstructure/kyle-lambda';
import lobSimulation from '../microstructure/lob-simulation';
import mrrModel from '../microstructure/mrr-model';
import pinModel from '../microstructure/pin-model';
import priceImpactAmihud from '../microstructure/price-impact-amihud';
import tca from '../microstructure/tca';
import vpinModel from '../microstructure/vpin-model';
import vwapTwap from '../microstructure/vwap-twap';

export const MICROSTRUCTURE_ACADEMY: Record<string, AcademyDossier> = {
  [almgrenChriss.id]: almgrenChriss,
  [asymmetricAmihud.id]: asymmetricAmihud,
  [glostenMilgrom.id]: glostenMilgrom,
  [implementationShortfall.id]: implementationShortfall,
  [kyleLambda.id]: kyleLambda,
  [lobSimulation.id]: lobSimulation,
  [mrrModel.id]: mrrModel,
  [pinModel.id]: pinModel,
  [priceImpactAmihud.id]: priceImpactAmihud,
  [tca.id]: tca,
  [vpinModel.id]: vpinModel,
  [vwapTwap.id]: vwapTwap,
};
