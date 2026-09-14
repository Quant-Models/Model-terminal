import { expect, Page } from '@playwright/test';

export interface LaunchTarget {
  id: string;
  name: string;
  query?: string;
}

export const LANDING_HERO = 'QUANTITATIVE EXECUTION KERNEL';
export const SEARCH_PLACEHOLDER = '> SEARCH_MODEL_DATABASE...';
export const LAUNCH_BUTTON = '// LAUNCH_ENGINE //';

const BENIGN_ERROR_PATTERNS: RegExp[] = [
  /width\(-1\) and height\(-1\) of chart should be greater than 0/,
  /favicon/,
];

export async function seedDeterminism(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('qnt_eula_accepted_v2', 'true');
    localStorage.setItem('qnt_consent_banner_dismissed', 'true');
    let seed = 42;
    const mulberry32 = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    Math.random = mulberry32;
  });
}

export interface ConsoleTracker {
  errors: string[];
  pageErrors: string[];
  assertClean(): void;
}

export function trackConsole(page: Page): ConsoleTracker {
  const errors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (BENIGN_ERROR_PATTERNS.some((re) => re.test(text))) return;
    errors.push(text);
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  return {
    errors,
    pageErrors,
    assertClean() {
      const all = [...errors, ...pageErrors];
      expect(all, `unexpected console/page errors:\n${all.join('\n')}`).toEqual([]);
    },
  };
}

export async function gotoLanding(page: Page): Promise<void> {
  await seedDeterminism(page);
  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

export async function openDashboard(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'BROWSE ALL MODELS' }).first().click();
  await page.getByRole('button', { name: /OR BROWSE ALL/ }).click();
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toBeVisible();
}

export async function openAcademyFromLanding(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'ACADEMY' }).first().click();
  await expect(
    page.getByRole('button', { name: '[1] THEORETICAL_CONTEXT' }).first()
  ).toBeVisible();
}

export async function expectWorkspaceLive(page: Page): Promise<void> {
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toHaveCount(0);
  await expect(page.locator('h1').first()).toBeVisible();
}

export async function launchModel(page: Page, target: LaunchTarget): Promise<void> {
  const search = page.getByPlaceholder(SEARCH_PLACEHOLDER);
  await search.fill(target.query ?? target.name);

  const heading = page.getByRole('heading', { name: target.name, exact: true }).first();
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeVisible();

  const card = heading.locator(
    'xpath=ancestor::div[.//button[contains(normalize-space(.), "LAUNCH_ENGINE")]][1]'
  );
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('button', { name: /LAUNCH_ENGINE/ }).click();

  await expectWorkspaceLive(page);
}

export async function backToDashboardFromWorkspace(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Back/ }).first().click();
  await expect(page.getByPlaceholder(SEARCH_PLACEHOLDER)).toBeVisible();
}
