import { test, expect, Page } from '@playwright/test';
import {
  gotoLanding,
  openDashboard,
  openAcademyFromLanding,
  launchModel,
  LaunchTarget,
} from './helpers';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function waitFontsReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const families = [
      'Inter',
      'JetBrains Mono',
      'KaTeX_Main',
      'KaTeX_Math',
      'KaTeX_AMS',
      'KaTeX_Size1',
      'KaTeX_Size2',
      'KaTeX_Size3',
      'KaTeX_Size4',
      'KaTeX_Caligraphic',
      'KaTeX_Fraktur',
      'KaTeX_SansSerif',
      'KaTeX_Script',
      'KaTeX_Typewriter',
    ];
    for (const family of families) {
      for (const weight of ['400', '700']) {
        await (document as Document & { fonts: FontFaceSet }).fonts
          .load(`${weight} 16px ${family}`)
          .catch(() => {});
      }
    }
    await (document as Document & { fonts: FontFaceSet }).fonts.ready;
  });
}

async function freezeAndSettle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.clock.fastForward(5000);
  await waitFontsReady(page);
  await page.waitForTimeout(1000);
}

test('visual: landing', async ({ page }) => {
  await page.clock.install();
  await gotoLanding(page);
  await freezeAndSettle(page);
  await expect(page).toHaveScreenshot('landing.png');
});

test('visual: dashboard', async ({ page }) => {
  await page.clock.install();
  await gotoLanding(page);
  await openDashboard(page);
  await freezeAndSettle(page);
  const date = page.getByText(DATE_PATTERN).first();
  const dateMatches = await date.count();
  await expect(page).toHaveScreenshot('dashboard.png', { mask: dateMatches ? [date] : [] });
});

test('visual: academy', async ({ page }) => {
  await page.clock.install();
  await gotoLanding(page);
  await openAcademyFromLanding(page);
  await freezeAndSettle(page);
  await expect(page).toHaveScreenshot('academy.png');
});

const GARCH: LaunchTarget = { id: 'GARCH', name: 'GARCH / EGARCH / TGARCH' };
const ALMGREN_CHRISS: LaunchTarget = { id: 'ALMGREN_CHRISS', name: 'Almgren-Chriss Framework' };
const MONTE_CARLO: LaunchTarget = { id: 'MONTE_CARLO_PORTFOLIO', name: 'Monte Carlo Portfolio Simulation' };

for (const target of [GARCH, ALMGREN_CHRISS, MONTE_CARLO]) {
  test(`visual: workspace ${target.id}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.install();
    await gotoLanding(page);
    await openDashboard(page);
    await launchModel(page, target);
    await freezeAndSettle(page);
    try {
      await expect(page).toHaveScreenshot(`workspace-${target.id}.png`);
    } catch (err) {
      if (err instanceof Error && err.message.includes("doesn't exist")) {
        // First run: Playwright wrote the actual — baseline created for next run.
        return;
      }
      throw err;
    }
  });
}
