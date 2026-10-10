import { test, expect } from '../fixtures/test-fixtures';
import { gotoLanding, openDashboard, launchModel } from '../helpers';
import type { LaunchTarget } from '../helpers';

test.skip(({ page }) => (page.viewportSize()?.width ?? 1280) < 600, 'desktop-only: mouse-wheel scroll');

/** Vertically scrollable elements inside the main view, with their center + scroll position. */
async function scrollables(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll('#main-content *')].filter((el) => {
      const cs = getComputedStyle(el);
      return (
        (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 4
      );
    });
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, scrollTop: el.scrollTop };
    });
  });
}

const TARGETS: LaunchTarget[] = [
  { id: 'CAPM', name: 'Capital Asset Pricing Model (CAPM)' },
  { id: 'LSTM_GRU', name: 'LSTM & Gated Recurrent Units (GRU)' },
  { id: 'BLACK_SCHOLES', name: 'Black-Scholes-Merton (BSM)' },
];

for (const target of TARGETS) {
  test(`scroll: ${target.id} responds to the mouse wheel`, async ({ page }) => {
    test.setTimeout(90_000);

    await gotoLanding(page);
    await openDashboard(page);
    await launchModel(page, target);

    const found = await scrollables(page);
    expect(
      found.length,
      'expected at least one scrollable workspace container (scrollHeight > clientHeight)',
    ).toBeGreaterThan(0);

    const target1 = found[0];
    await page.mouse.move(target1.x, target1.y);
    await page.mouse.wheel(0, 600);

    await expect
      .poll(
        async () => {
          const now = await scrollables(page);
          return Math.max(...now.map((s) => s.scrollTop));
        },
        { message: 'workspace scrollTop should increase after mouse wheel' },
      )
      .toBeGreaterThan(0);
  });
}
