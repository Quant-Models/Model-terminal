// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { ModelQualityBadges } from '../components/ModelQualityBadge';
import { useModelRuntimeContext } from '../shared/modelRuntimeContext';

function renderBadges(modelId: string) {
  return render(React.createElement(ModelQualityBadges, { modelId }));
}

describe('ModelQualityBadges: canonical taxonomy rendering', () => {
  beforeEach(() => {
    useModelRuntimeContext.setState({ contexts: {} });
  });
  afterEach(() => {
    cleanup();
  });

  it('renders Black-Scholes as ANALYTICAL / production-candidate', () => {
    renderBadges('BLACK_SCHOLES');
    expect(screen.getByText('ANALYTICAL')).toBeTruthy();
    expect(screen.getByText('PROD')).toBeTruthy();
  });

  it('renders SABR as APPROXIMATION / research-prototype', () => {
    renderBadges('SABR');
    expect(screen.getByText('APPROX')).toBeTruthy();
    expect(screen.getByText('RESEARCH')).toBeTruthy();
  });

  it('renders UNLABELED when no metadata is registered', () => {
    renderBadges('NO_SUCH_MODEL');
    expect(screen.getByText('UNLABELED')).toBeTruthy();
  });
});

describe('ModelQualityBadges: dynamic tier switching', () => {
  beforeEach(() => {
    useModelRuntimeContext.setState({ contexts: {} });
  });
  afterEach(() => {
    cleanup();
  });

  it('keeps FinBERT educational until real weights load, then promotes to production', () => {
    renderBadges('FIN_BERT');
    expect(screen.getByText('DEMO SIM')).toBeTruthy();
    expect(screen.getByText('EDUCATIONAL·DYN')).toBeTruthy();

    cleanup();
    useModelRuntimeContext
      .getState()
      .setModelRuntimeContext('FIN_BERT', { isRealModelLoaded: true });
    renderBadges('FIN_BERT');
    expect(screen.getByText('DEMO SIM')).toBeTruthy();
    expect(screen.getByText('PROD·DYN')).toBeTruthy();
  });

  it('promotes DQN / PPO to research prototype when a trained policy is attached', () => {
    useModelRuntimeContext.getState().setModelRuntimeContext('DQN_AGENT', { isTrained: true });
    useModelRuntimeContext.getState().setModelRuntimeContext('PPO_ALGORITHM', { isTrained: true });

    renderBadges('DQN_AGENT');
    expect(screen.getByText('RESEARCH·DYN')).toBeTruthy();

    cleanup();
    renderBadges('PPO_ALGORITHM');
    expect(screen.getByText('RESEARCH·DYN')).toBeTruthy();
  });

  it('never promotes a non-dynamic model even when flags are set', () => {
    useModelRuntimeContext
      .getState()
      .setModelRuntimeContext('BLACK_SCHOLES', { isRealModelLoaded: true, isTrained: true });
    renderBadges('BLACK_SCHOLES');
    expect(screen.getByText('PROD')).toBeTruthy();
    expect(screen.queryByText(/·DYN/)).toBeNull();
  });
});
