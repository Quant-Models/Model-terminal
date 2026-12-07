import { useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, ChartLine, Layers3, Sigma, Waves } from 'lucide-react';
import { ALL_MODELS, DOMAINS, getModelById } from '../shared/types/models';
import type { FinancialDomain } from '../shared/types/models';
import { ComplianceFooter } from './ComplianceFooter';
import { LandingScenario } from './LandingHeroCharts';
import './landing-page.css';

const COLLECTIONS = [
  {
    label: 'Essentials',
    models: [
      { id: 'BLACK_SCHOLES', title: 'Black–Scholes', description: 'See how volatility, time and strike shape the price of an option.', icon: ChartLine, color: 'mint' },
      { id: 'MVO', title: 'Markowitz', description: 'Explore how diversification changes the balance of risk and return.', icon: Layers3, color: 'lavender' },
      { id: 'GARCH', title: 'GARCH', description: 'Follow a market shock through a changing volatility forecast.', icon: Waves, color: 'gold' },
    ],
  },
  {
    label: 'Options & volatility',
    models: [
      { id: 'HESTON', title: 'Heston', description: 'Explore option prices when volatility changes along its own path.', icon: Waves, color: 'mint' },
      { id: 'SABR', title: 'SABR', description: 'See how the implied-volatility smile changes across strikes.', icon: ChartLine, color: 'lavender' },
      { id: 'BINOMIAL', title: 'Binomial lattice', description: 'Trace an option price backward through possible stock moves.', icon: Layers3, color: 'gold' },
    ],
  },
  {
    label: 'Portfolios & risk',
    models: [
      { id: 'VAR', title: 'Value at Risk', description: 'Estimate the loss threshold at a chosen confidence level.', icon: ChartLine, color: 'mint' },
      { id: 'BLACK_LITTERMAN', title: 'Black–Litterman', description: 'See how investor views shift a portfolio away from equilibrium.', icon: Layers3, color: 'lavender' },
      { id: 'CVAR', title: 'Expected Shortfall', description: 'Estimate the average loss beyond a chosen tail threshold.', icon: Waves, color: 'gold' },
    ],
  },
  {
    label: 'Signals & forecasts',
    models: [
      { id: 'KALMAN_FILTER', title: 'Kalman filter', description: 'Use noisy observations to estimate a changing hidden value.', icon: Waves, color: 'mint' },
      { id: 'OU_PROCESS', title: 'Ornstein–Uhlenbeck', description: 'See how quickly a process moves back toward its long-run mean.', icon: ChartLine, color: 'lavender' },
      { id: 'LSTM_GRU', title: 'LSTM & GRU', description: 'Explore how recurrent networks carry information across a sequence.', icon: Layers3, color: 'gold' },
    ],
  },
];

interface LandingPageProps {
  onLaunchEngine: () => void;
  onLaunchAcademy?: () => void;
  onQuickDeploy: (domain: FinancialDomain, searchQuery: string) => void;
  onOpenTerms?: () => void;
  onOpenPrivacy?: () => void;
  onOpenRisk?: () => void;
}

export function LandingPage({
  onLaunchEngine,
  onLaunchAcademy,
  onQuickDeploy,
  onOpenTerms = () => {},
  onOpenPrivacy = () => {},
  onOpenRisk = () => {},
}: LandingPageProps) {
  const [collection, setCollection] = useState(0);

  function openModel(id: string) {
    const model = getModelById(id);
    if (model) onQuickDeploy(model.domain, model.name);
  }

  return (
    <main className="quant-landing">
      <header className="quant-landing__header">
        <div className="quant-landing__wrap quant-landing__nav">
          <a className="quant-landing__brand" href="#main-content">
            <span className="quant-landing__mark"><Sigma size={17} aria-hidden="true" /></span>
            Model Terminal
          </a>
          <nav aria-label="Landing page" className="quant-landing__links">
            <a href="#featured-models">Featured models</a>
            {onLaunchAcademy && <button type="button" onClick={onLaunchAcademy}>Learn</button>}
          </nav>
          <button type="button" onClick={onLaunchEngine} className="quant-landing__nav-button">
            Open terminal <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="quant-landing__wrap">
        <section className="quant-landing__hero" aria-labelledby="landing-title">
          <div className="quant-landing__intro">
            <h1 id="landing-title">Quant finance,<br /><em>in motion.</em></h1>
            <p>Explore the math behind markets. Adjust model inputs, see what changes, and learn why.</p>
            <div className="quant-landing__actions">
              <button type="button" onClick={onLaunchEngine} className="quant-landing__primary">
                Browse all models <ArrowRight size={18} aria-hidden="true" />
              </button>
              {onLaunchAcademy && (
                <button type="button" onClick={onLaunchAcademy} className="quant-landing__secondary">
                  <BookOpen size={17} aria-hidden="true" /> Academy
                </button>
              )}
            </div>
            <div className="quant-landing__facts">
              <span><strong>{ALL_MODELS.length}</strong> models</span>
              <span><strong>{DOMAINS.length}</strong> financial domains</span>
            </div>
          </div>
          <LandingScenario />
        </section>

        <section id="featured-models" className="quant-landing__featured" aria-labelledby="featured-title">
          <h2 id="featured-title">Start with a model</h2>
          <div className="quant-landing__filters" role="group" aria-label="Featured categories">
            {COLLECTIONS.map(({ label }, index) => (
              <button type="button" key={label} aria-pressed={collection === index} onClick={() => setCollection(index)}>
                {label}
              </button>
            ))}
          </div>
          <div key={collection} className="quant-landing__cards">
            {COLLECTIONS[collection].models.map(({ id, title, description, icon: Icon, color }) => (
              <button type="button" key={id} data-color={color} className="quant-landing__card" onClick={() => openModel(id)}>
                <span className="quant-landing__card-icon"><Icon size={22} aria-hidden="true" /></span>
                <ArrowUpRight className="quant-landing__card-arrow" size={19} aria-hidden="true" />
                <span className="quant-landing__card-title">{title}</span>
                <span className="quant-landing__card-description">{description}</span>
              </button>
            ))}
          </div>
        </section>
        <ComplianceFooter onOpenTerms={onOpenTerms} onOpenPrivacy={onOpenPrivacy} onOpenRisk={onOpenRisk} />
      </div>
    </main>
  );
}
