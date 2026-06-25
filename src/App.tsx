import React, { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { Home, Cpu, BookOpen, GraduationCap, BookText } from 'lucide-react';
import TriPanelShell from './components/TriPanelShell';
import { useTriPanelStore } from './store/triPanelStore';
import { BsmEngine } from './components/BsmEngine';
import { CAPMWorkspace } from './components/CAPMWorkspace';
import { FamaFrenchWorkspace } from './components/FamaFrenchWorkspace';
import { DDMWorkspace } from './components/DDMWorkspace';
import { FamaFrench5Workspace } from './components/FamaFrench5Workspace';
import { DCFWorkspace } from './components/DCFWorkspace';
import { FCFEWorkspace } from './components/FCFEWorkspace';
import { FCFFWorkspace } from './components/FCFFWorkspace';
import { ARIMAWorkspace } from './components/ARIMAWorkspace';
import { GARCHWorkspace } from './components/GARCHWorkspace';
import { VARWorkspace } from './components/VARWorkspace';
import { ECMWorkspace } from './components/ECMWorkspace';
import { OUWorkspace } from './components/OUWorkspace';
import { KalmanWorkspace } from './components/KalmanWorkspace';
import { GrangerWorkspace } from './components/GrangerWorkspace';
import { BollingerWorkspace } from './components/BollingerWorkspace';
import { BSMWorkspace } from './components/BSMWorkspace';
import { LatticeWorkspace } from './components/LatticeWorkspace';
import { HestonWorkspace } from './components/HestonWorkspace';
import { SABRWorkspace } from './components/SABRWorkspace';
import { SabrEngine } from './components/SabrEngine';
import { LocalVolWorkspace } from './components/LocalVolWorkspace';
import { VIXWorkspace } from './components/VIXWorkspace';
import { GlostenMilgromWorkspace } from './components/GlostenMilgromWorkspace';
import { KyleLambdaWorkspace } from './components/KyleLambdaWorkspace';
import { AmihudIlliquidityWorkspace } from './components/AmihudIlliquidityWorkspace';
import { AsymmetricAmihudWorkspace } from './components/AsymmetricAmihudWorkspace';
import { PINWorkspace } from './components/PINWorkspace';
import { VPINWorkspace } from './components/VPINWorkspace';
import { MRRWorkspace } from './components/MRRWorkspace';
import { GBDTWorkspace } from './components/GBDTWorkspace';
import { RF_SVMWorkspace } from './components/RF_SVMWorkspace';
import { LSTMGRUWorkspace } from './components/LSTMGRUWorkspace';
import { FinBERTWorkspace } from './components/FinBERTWorkspace';
import { LexiconSentimentWorkspace } from './components/LexiconSentimentWorkspace';
import { LassoRegressionWorkspace } from './components/LassoRegressionWorkspace';
import { RidgeRegressionWorkspace } from './components/RidgeRegressionWorkspace';
import { ElasticNetWorkspace } from './components/ElasticNetWorkspace';
import { MambaWorkspace } from './components/MambaWorkspace';
import { DeepHedgingWorkspace } from './components/DeepHedgingWorkspace';
import { PPOWorkspace } from './components/PPOWorkspace';
import { DQNWorspace } from './components/DQNWorspace';
import { NelsonSiegelWorkspace } from './components/NelsonSiegelWorkspace';
import { MertonWorkspace } from './components/MertonWorkspace';
import { CreditMetricsWorkspace } from './components/CreditMetricsWorkspace';
import { Black76Workspace } from './components/Black76Workspace';
import { CPMMWorkspace } from './components/CPMMWorkspace';
import { ConcentratedLiquidityWorkspace } from './components/ConcentratedLiquidityWorkspace';
import { ImpermanentLossWorkspace } from './components/ImpermanentLossWorkspace';
import { PerpetualFundingWorkspace } from './components/PerpetualFundingWorkspace';
import { OUJumpWorkspace } from './components/OUJumpWorkspace';
import { CrackSpreadWorkspace } from './components/CrackSpreadWorkspace';
import { SparkSpreadWorkspace } from './components/SparkSpreadWorkspace';
import { GibsonSchwartzWorkspace } from './components/GibsonSchwartzWorkspace';
import { SRISKWorkspace } from './components/SRISKWorkspace';
import { CoVaRWorkspace } from './components/CoVaRWorkspace';
import { CVaRClimateWorkspace } from './components/CVaRClimateWorkspace';
import { NetworkContagionWorkspace } from './components/NetworkContagionWorkspace';
import { Dashboard } from './components/Dashboard';

import { LandingPage } from './components/LandingPage';
import { QuantAcademy } from './components/QuantAcademy';
import { RiskDisclaimerModal } from './components/RiskDisclaimerModal';
import { EULAModal, isEULAAccepted, acceptEULA, declineEULA } from './compliance/EULAModal';
import { PrivacyFramework } from './compliance/PrivacyFramework';
import { ConsentBanner } from './compliance/ConsentBanner';
import { DocPanel } from './docs/DocPanel';
import { useAuditStore, emitParamAudit } from './compliance/auditStore';
import type { FinancialDomain } from './shared/types/models';

const HAS_DEDICATED_WORKSPACE = new Set([
 'BLACK_SCHOLES', 'CAPM', 'FAMA_FRENCH', 'FF3', 'FAMA_FRENCH_5',
 'DDM', 'DCF', 'FCFE', 'FCFF', 'ARIMA', 'GARCH', 'VAR_ECONOMETRIC',
 'ECM', 'OU_PROCESS', 'KALMAN_FILTER', 'GRANGER_CAUSALITY', 'BOLLINGER_BANDS',
 'BINOMIAL', 'HESTON', 'SABR', 'LOCAL_VOL', 'VIX_VARIANCE',
 'GLOSTEN_MILGROM', 'KYLE_LAMBDA', 'PRICE_IMPACT_AMIHUD', 'ASYMMETRIC_AMIHUD',
 'PIN_MODEL', 'VPIN_MODEL', 'MRR_MODEL', 'GRADIENT_BOOSTED_TREES',
 'RF_SVM', 'RANDOM_FOREST', 'LSTM_GRU', 'LSTM', 'FIN_BERT',
 'SENTIMENT_ANALYSIS', 'LASSO_REGRESSION', 'RIDGE_REGRESSION', 'ELASTIC_NET',
 'MAMBA_S4', 'DEEP_HEDGING_RL', 'PPO_ALGORITHM', 'DQN_AGENT',
 'NELSON_SIEGEL', 'MERTON_CREDIT', 'CREDITMETRICS', 'BLACK_CAP_FLOOR',
 'CPMM', 'CONCENTRATED_LIQUIDITY', 'IMPERMANENT_LOSS', 'PERPETUAL_FUNDING',
 'OU_JUMP', 'CRACK_SPREAD', 'SPARK_SPREAD', 'GIBSON_SCHWARTZ',
 'SRISK', 'COVAR', 'CVAR_CLIMATE', 'NETWORK_CONTAGION',
]);

export default function App() {
 const [currentView, setCurrentView] = useState<'landing' | 'dashboard' | 'engine' | 'academy'>('landing');
 const [selectedModel, setSelectedModel] = useState<string | null>(null);

 const [academyModel, setAcademyModel] = useState<string | undefined>(undefined);
 const [terminalDomain, setTerminalDomain] = useState<FinancialDomain | 'ALL'>('ALL');
 const [terminalSearch, setTerminalSearch] = useState('');
 const [isTermsOpen, setIsTermsOpen] = useState<'terms' | 'privacy' | 'risk' | null>(null);

 const [isEULAOpen, setIsEULAOpen] = useState(false);
 const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
 const [isDocOpen, setIsDocOpen] = useState(false);

 useEffect(() => {
 const accepted = isEULAAccepted();
 if (!accepted && currentView !== 'landing') {
  setIsEULAOpen(true);
 }
 }, [currentView]);

 useEffect(() => {
 const handler = () => setIsPrivacyOpen(true);
 window.addEventListener('open-privacy-settings', handler);
 return () => window.removeEventListener('open-privacy-settings', handler);
 }, []);

 const handleSelectModel = (modelId: string) => {
 setSelectedModel(modelId);
 setCurrentView('engine');
 useTriPanelStore.getState().setActiveModel(modelId);
 };

 const handleBackToDashboard = () => {
 setCurrentView('dashboard');
 };

 const handleBackToLanding = () => {
 setTerminalDomain('ALL');
 setTerminalSearch('');
 setCurrentView('landing');
 };

 const handleStudyModel = (modelId: string) => {
 setAcademyModel(modelId);
 setCurrentView('academy');
 };

 const handleQuickDeploy = (domain: FinancialDomain, searchQuery: string) => {
 setTerminalDomain(domain);
 setTerminalSearch(searchQuery);
 setCurrentView('dashboard');
 };

 const handleLaunchFromAcademy = (modelId: string) => {
 setSelectedModel(modelId);
 setCurrentView('engine');
 };

 const handleOpenAcademy = () => {
 setAcademyModel(undefined);
 setCurrentView('academy');
 };

 const handleEULAAccept = () => {
 acceptEULA();
 setIsEULAOpen(false);
 useAuditStore.getState().addEntry({
  userId: 'LOCAL',
  modelId: 'SYSTEM',
  action: 'CONSENT_UPDATE',
  severity: 'INFO',
  metadata: { consentType: 'EULA', action: 'accepted' },
  sessionId: crypto.randomUUID().slice(0, 12),
 });
 };

 const handleEULADecline = () => {
 declineEULA();
 setIsEULAOpen(false);
 };

 return (
  <div className="min-h-screen md:min-h-screen w-full max-w-[100vw] overflow-x-hidden flex flex-col font-mono md:overflow-hidden select-none pb-[4.5rem] md:pb-0" style={{ backgroundColor: '#0a0b0d', color: 'rgba(255,255,255,0.4)' }}>
   <Toaster position="top-right" toastOptions={{ style: { background: '#0a0b0d', color: '#fff', border: '1px solid rgba(255,255,255,0.08)' } }} />

  <div className="flex-1 w-full min-h-0 flex flex-col relative overflow-hidden">
  {currentView === 'landing' && (
   <LandingPage
   onLaunchEngine={() => setCurrentView('dashboard')}
   onLaunchAcademy={handleOpenAcademy}
   onQuickDeploy={handleQuickDeploy}
   onOpenTerms={() => setIsTermsOpen('terms')}
   onOpenPrivacy={() => setIsTermsOpen('privacy')}
   onOpenRisk={() => setIsTermsOpen('risk')}
   />
  )}
  {currentView === 'dashboard' && (
   <Dashboard
   onSelectModel={handleSelectModel}
   onStudyModel={handleStudyModel}
   initialDomain={terminalDomain}
   initialSearchQuery={terminalSearch}
   onQuickDeploy={handleQuickDeploy}
   onBackToLanding={handleBackToLanding}
   />
  )}
  {currentView === 'engine' && selectedModel === 'BLACK_SCHOLES' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <BSMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'CAPM' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CAPMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'FAMA_FRENCH' || selectedModel === 'FF3')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <FamaFrenchWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'FAMA_FRENCH_5') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <FamaFrench5Workspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'DDM' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <DDMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'DCF' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <DCFWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'FCFE' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <FCFEWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'FCFF' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <FCFFWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'ARIMA' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <ARIMAWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'GARCH' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <GARCHWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'VAR_ECONOMETRIC' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <VARWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'ECM' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <ECMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'OU_PROCESS' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <OUWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'KALMAN_FILTER' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <KalmanWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'GRANGER_CAUSALITY' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <GrangerWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'BOLLINGER_BANDS' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <BollingerWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'BINOMIAL' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <LatticeWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'HESTON' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <HestonWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'SABR' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <SabrEngine onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'LOCAL_VOL' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <LocalVolWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'VIX_VARIANCE' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <VIXWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'GLOSTEN_MILGROM' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <GlostenMilgromWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'KYLE_LAMBDA' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <KyleLambdaWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'PRICE_IMPACT_AMIHUD' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <AmihudIlliquidityWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel === 'ASYMMETRIC_AMIHUD' && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <AsymmetricAmihudWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && (selectedModel === 'PIN_MODEL') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <PINWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && (selectedModel === 'VPIN_MODEL') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <VPINWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && (selectedModel === 'MRR_MODEL') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <MRRWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && (selectedModel === 'GRADIENT_BOOSTED_TREES') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <GBDTWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'RF_SVM' || selectedModel === 'RANDOM_FOREST')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <RF_SVMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'LSTM_GRU' || selectedModel === 'LSTM')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <LSTMGRUWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'FIN_BERT') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <FinBERTWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'SENTIMENT_ANALYSIS') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <LexiconSentimentWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'LASSO_REGRESSION') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <LassoRegressionWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'RIDGE_REGRESSION') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <RidgeRegressionWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'ELASTIC_NET') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <ElasticNetWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'MAMBA_S4') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <MambaWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'DEEP_HEDGING_RL') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <DeepHedgingWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'PPO_ALGORITHM') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <PPOWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'DQN_AGENT') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <DQNWorspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && selectedModel === 'NELSON_SIEGEL') && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <NelsonSiegelWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'MERTON_CREDIT')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <MertonWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'CREDITMETRICS')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CreditMetricsWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'BLACK_CAP_FLOOR')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <Black76Workspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'CPMM')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CPMMWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'CONCENTRATED_LIQUIDITY')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <ConcentratedLiquidityWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'IMPERMANENT_LOSS')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <ImpermanentLossWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'PERPETUAL_FUNDING')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <PerpetualFundingWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'OU_JUMP')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <OUJumpWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'CRACK_SPREAD')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CrackSpreadWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'SPARK_SPREAD')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <SparkSpreadWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'GIBSON_SCHWARTZ')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <GibsonSchwartzWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'SRISK')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <SRISKWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'COVAR')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CoVaRWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'CVAR_CLIMATE')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <CVaRClimateWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {(currentView === 'engine' && (selectedModel === 'NETWORK_CONTAGION')) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <NetworkContagionWorkspace onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'engine' && selectedModel && !HAS_DEDICATED_WORKSPACE.has(selectedModel) && (
   <div className="h-full w-full absolute inset-0 z-40 md:relative md:z-0 engine-workspace-wrapper">
   <TriPanelShell onBack={handleBackToDashboard} />
   </div>
  )}
  {currentView === 'academy' && (
   <QuantAcademy onLaunchEngine={handleLaunchFromAcademy} initialModel={academyModel} />
  )}
  </div>

  <RiskDisclaimerModal isOpen={isTermsOpen === 'risk'} onClose={() => setIsTermsOpen(null)} />

  <EULAModal isOpen={isEULAOpen} onAccept={handleEULAAccept} onDecline={handleEULADecline} />
  <PrivacyFramework isOpen={isPrivacyOpen || isTermsOpen === 'privacy'} onClose={() => { setIsPrivacyOpen(false); setIsTermsOpen(null); }} />

  <DocPanel modelId={selectedModel} isOpen={isDocOpen} onClose={() => setIsDocOpen(false)} />

  <ConsentBanner />

  {(currentView === 'engine' || currentView === 'dashboard') && (
   <button
    onClick={() => setIsDocOpen((prev) => !prev)}
    className="fixed bottom-24 right-6 z-50 w-10 h-10 rounded-none flex items-center justify-center transition-all"
    style={{
    background: '#0a0b0d',
    border: '1px solid rgba(255,255,255,0.08)',
    }}
    title="Toggle Documentation"
   >
    <BookText size={16} className={isDocOpen ? 'text-emerald-400' : 'text-white/40'} />
  </button>
  )}

  <div className="md:hidden fixed bottom-0 left-0 right-0 h-[4.5rem] orbital-hud z-50 flex justify-around items-center px-2 safe-area-bottom" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
   <button
    onClick={() => setCurrentView('landing')}
    className={`flex flex-col items-center justify-center w-full min-h-[44px] space-y-1 ${currentView === 'landing' ? 'text-cyan-400' : 'text-white/25'}`}
   >
    <BookOpen size={24} />
    <span className="text-[10px] font-mono font-bold tracking-wider">Foundations</span>
   </button>
   <button
    onClick={() => { setCurrentView('dashboard'); setTerminalSearch(''); setTerminalDomain('ALL'); }}
    className={`flex flex-col items-center justify-center w-full min-h-[44px] space-y-1 ${currentView === 'dashboard' ? 'text-cyan-400' : 'text-white/25'}`}
   >
    <Home size={24} />
    <span className="text-[10px] font-mono font-bold tracking-wider">Terminal</span>
   </button>
   <button
    onClick={handleOpenAcademy}
    className={`flex flex-col items-center justify-center w-full min-h-[44px] space-y-1 ${currentView === 'academy' ? 'text-emerald-400' : 'text-white/25'}`}
   >
    <GraduationCap size={24} />
    <span className="text-[10px] font-mono font-bold tracking-wider">Academy</span>
   </button>
   <button
    onClick={() => selectedModel ? setCurrentView('engine') : setCurrentView('dashboard')}
    disabled={!selectedModel}
    className={`flex flex-col items-center justify-center w-full min-h-[44px] space-y-1 ${!selectedModel ? 'opacity-30 cursor-not-allowed text-white/25' : currentView === 'engine' ? 'text-emerald-400' : 'text-white/25'}`}
   >
    <Cpu size={24} />
    <span className="text-[10px] font-mono font-bold tracking-wider">Engine</span>
   </button>
  </div>
 </div>
 );
}
