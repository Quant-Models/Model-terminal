import { useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { isMotionReduced, useA11yStore } from '../a11y/a11yStore';
import { bsmPrice } from '../math/bsm';
import { boxMuller, seededRandom } from '../math/random';

const INITIAL_PRICE = 100;
const VOLATILITIES = [15, 25, 40] as const;
const STEPS = 80;
const RATE = 0;
const QUANTILE_95 = 1.64485362695147;

function pricePaths(volatility: number) {
  return [43, 105, 177, 260, 407].map((seed) => {
    const random = seededRandom(seed);
    let brownian = 0;
    return Array.from({ length: STEPS + 1 }, (_, step) => {
      if (step > 0) brownian += boxMuller(random) / Math.sqrt(STEPS);
      return INITIAL_PRICE * Math.exp((RATE - volatility ** 2 / 2) * step / STEPS + volatility * brownian);
    });
  });
}

function ScenarioChart({ volatility }: { volatility: number }) {
  const chart = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useA11yStore(isMotionReduced);

  useEffect(() => {
    const canvas = chart.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const paths = pricePaths(volatility);
    const quantile = (t: number, z: number) => INITIAL_PRICE * Math.exp(
      (RATE - volatility ** 2 / 2) * t + z * volatility * Math.sqrt(t),
    );
    let width = 0;
    let height = 0;
    let ratio = 1;
    let frame = 0;
    let progress = reducedMotion ? 1 : 0;
    const started = performance.now();

    function resize() {
      if (!canvas || !ctx) return;
      const size = canvas.getBoundingClientRect();
      width = size.width;
      height = size.height;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      draw();
    }

    function draw() {
      if (!ctx || width < 80 || height < 80) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const left = 8;
      const right = width - 36;
      const top = 12;
      const bottom = height - 27;
      const x = (t: number) => left + t * (right - left);
      const y = (price: number) => bottom - (price - 40) / 160 * (bottom - top);
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.lineWidth = 1;
      ctx.textBaseline = 'middle';

      for (const price of [50, 100, 150, 200]) {
        ctx.strokeStyle = price === 100 ? 'rgba(163, 175, 191, 0.22)' : 'rgba(163, 175, 191, 0.12)';
        ctx.beginPath();
        ctx.moveTo(left, y(price));
        ctx.lineTo(right, y(price));
        ctx.stroke();
        ctx.fillStyle = '#a3afbf';
        ctx.fillText('$' + price, right + 8, y(price));
      }
      for (const month of [0, 3, 6, 9, 12]) {
        const at = x(month / 12);
        ctx.strokeStyle = 'rgba(163, 175, 191, 0.10)';
        ctx.beginPath();
        ctx.moveTo(at, top);
        ctx.lineTo(at, bottom);
        ctx.stroke();
        ctx.fillStyle = '#a3afbf';
        ctx.textAlign = month === 0 ? 'left' : month === 12 ? 'right' : 'center';
        ctx.fillText(month + 'm', at, height - 11);
      }
      ctx.textAlign = 'left';

      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 1, top, (right - left) * progress + 2, bottom - top);
      ctx.clip();

      const band = ctx.createLinearGradient(left, 0, right, 0);
      band.addColorStop(0, 'rgba(101, 226, 172, 0.02)');
      band.addColorStop(1, 'rgba(101, 226, 172, 0.19)');
      ctx.beginPath();
      ctx.moveTo(left, y(INITIAL_PRICE));
      for (let i = 1; i <= STEPS; i++) {
        ctx.lineTo(x(i / STEPS), y(quantile(i / STEPS, QUANTILE_95)));
      }
      for (let i = STEPS; i >= 0; i--) {
        ctx.lineTo(x(i / STEPS), y(quantile(i / STEPS, -QUANTILE_95)));
      }
      ctx.closePath();
      ctx.fillStyle = band;
      ctx.fill();

      paths.forEach((path, index) => {
        ctx.beginPath();
        ctx.moveTo(left, y(INITIAL_PRICE));
        path.slice(1).forEach((price, step) => ctx.lineTo(x((step + 1) / STEPS), y(price)));
        const featured = index === paths.length - 1;
        ctx.strokeStyle = featured ? '#9be6bc' : 'rgba(124, 217, 183, 0.42)';
        ctx.lineWidth = featured ? 2 : 1;
        ctx.lineJoin = 'round';
        ctx.stroke();
      });
      ctx.restore();
    }

    function animate(now: number) {
      const elapsed = Math.min((now - started) / 1100, 1);
      progress = 1 - (1 - elapsed) ** 3;
      draw();
      if (progress < 1) frame = requestAnimationFrame(animate);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (progress < 1) frame = requestAnimationFrame(animate);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion, volatility]);

  return (
    <canvas
      ref={chart}
      className="quant-scenario__chart"
      role="img"
      aria-label={`Five simulated price paths over 12 months with a shaded 90% range at ${volatility * 100}% annual volatility.`}
    />
  );
}

export function LandingScenario() {
  const [volatility, setVolatility] = useState<number>(25);
  const price = bsmPrice(INITIAL_PRICE, INITIAL_PRICE, 1, RATE, volatility / 100, true);

  return (
    <figure className="quant-scenario" aria-labelledby="scenario-title">
      <div className="quant-scenario__header">
        <div className="quant-scenario__title">
          <span className="quant-scenario__icon"><Activity size={19} aria-hidden="true" /></span>
          <div>
            <h2 id="scenario-title">Volatility explorer</h2>
            <p>Simulated price paths</p>
          </div>
        </div>
        <div className="quant-scenario__price" aria-live="polite">
          <span>European call</span>
          <strong>{'$'}{price.toFixed(2)}</strong>
        </div>
      </div>
      <ScenarioChart volatility={volatility / 100} />
      <figcaption className="quant-scenario__caption">
        <div className="quant-scenario__controls" role="group" aria-label="Annual volatility">
          <span>Volatility</span>
          {VOLATILITIES.map((value) => (
            <button key={value} type="button" aria-pressed={volatility === value} onClick={() => setVolatility(value)}>
              {value}%
            </button>
          ))}
        </div>
        <span className="quant-scenario__legend"><i aria-hidden="true" /> 90% range</span>
      </figcaption>
      <p className="quant-scenario__assumptions">$100 spot and strike · 1 year · 0% rate · no dividends</p>
    </figure>
  );
}
