// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ParamSlider } from '../components/ParamSlider';

const base = {
  symbol: 'S',
  value: 100,
  min: 0,
  max: 200,
  step: 1,
  onChange: vi.fn(),
};

describe('ParamSlider extensions', () => {
  it('renders the label header when provided', () => {
    render(<ParamSlider {...base} label="Spot Price" />);
    expect(screen.getByText('Spot Price')).toBeTruthy();
  });

  it('omits the label header when not provided', () => {
    render(<ParamSlider {...base} />);
    expect(screen.queryByText('Spot Price')).toBeNull();
  });

  it('applies an accent-colored gradient track', () => {
    const { container } = render(<ParamSlider {...base} accentColor="#10b981" />);
    const range = container.querySelector('input[type=range]') as HTMLInputElement;
    expect((range.style.background as string)).toContain('linear-gradient');
    expect((range.style.background as string)).toContain('50%');
  });

  it('uses the shared mint accent when no color is supplied', () => {
    const { container } = render(<ParamSlider {...base} />);
    const range = container.querySelector('input[type=range]') as HTMLInputElement;
    expect(range.style.background).toContain('var(--terminal-accent');
    expect(range.style.background).toContain('50%');
  });

  it('editable input commits in-range values', () => {
    const onChange = vi.fn();
    render(<ParamSlider {...base} editable onChange={onChange} decimals={0} />);
    const input = screen.getByLabelText('Edit S') as HTMLInputElement;
    expect(input.value).toBe('100');
    fireEvent.change(input, { target: { value: '150' } });
    expect(onChange).toHaveBeenCalledWith(150);
  });

  it('editable input rejects out-of-range and non-numeric values', () => {
    const onChange = vi.fn();
    render(<ParamSlider {...base} editable onChange={onChange} />);
    const input = screen.getByLabelText('Edit S') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '999' } });
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(onChange).not.toHaveBeenCalled();
  });
});
