import { expect, test, type Locator } from '@playwright/test';

import { contrastRatio } from '../../src/lib/theme/contrast';
import { clearInvokeLog, installFakeBridge, invokeLog } from './fakeBridge';

test('adding, opening and removing workspaces keeps the registry in sync', async ({ page }) => {
  await installFakeBridge(page, { dialogPath: '/repo/beta' });
  await page.goto('/#/settings/workspaces');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  const alphaRow = page.getByRole('listitem').filter({ hasText: '/repo/p1' });
  await expect(alphaRow).toBeVisible();
  await clearInvokeLog(page);

  await page.getByRole('button', { name: 'Add workspace…' }).click();

  const betaRow = page.getByRole('listitem').filter({ hasText: '/repo/beta' });
  await expect(betaRow).toBeVisible();

  await betaRow.getByRole('button', { name: 'Open' }).click();
  await expect(page).toHaveURL(/#\/w\/project-2\/list$/);
  await expect(page.getByRole('heading', { name: 'List' })).toBeVisible();

  await page.goto('/#/settings/workspaces');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page
    .getByRole('listitem')
    .filter({ hasText: '/repo/p1' })
    .getByRole('button', { name: 'Remove' })
    .click();

  const dialog = page.getByRole('dialog', { name: 'Remove workspace?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove' }).click();

  await expect(page.getByRole('listitem').filter({ hasText: '/repo/p1' })).toHaveCount(0);

  const calls = await invokeLog(page);
  // Registry operations reload the cached bd status, but nothing in this flow
  // probes bd (only an explicit refresh does that in the real backend).
  expect(calls.filter((command) => command === 'bd_status:refresh')).toEqual([]);
  expect(calls).toContain('workspace_add');
  // Adding makes the new workspace active, so opening it only navigates.
  expect(calls).toContain('workspace_remove');
});

test('relocating a workspace moves its path and keeps its name', async ({ page }) => {
  await installFakeBridge(page, { dialogPath: '/repo/moved' });
  await page.goto('/#/settings/workspaces');
  const alphaRow = page.getByRole('listitem').filter({ hasText: '/repo/p1' });
  await expect(alphaRow).toBeVisible();

  await alphaRow.getByRole('button', { name: 'Relocate…' }).click();

  const moved = page.getByRole('listitem').filter({ hasText: '/repo/moved' });
  await expect(moved).toBeVisible();
  await expect(moved).toContainText('alpha');
  await expect(page.getByRole('listitem').filter({ hasText: '/repo/p1' })).toHaveCount(0);
});

test('the remove confirmation keeps focus inside and cancels with Escape', async ({ page }) => {
  await installFakeBridge(page);
  await page.goto('/#/settings/workspaces');
  const row = page.getByRole('listitem').filter({ hasText: '/repo/p1' });
  await row.getByRole('button', { name: 'Remove' }).click();

  const dialog = page.getByRole('dialog', { name: 'Remove workspace?' });
  await expect(dialog).toBeVisible();
  const focusInside = () =>
    page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
  expect(await focusInside()).toBe(true);

  await page.keyboard.press('Tab');
  expect(await focusInside()).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(row.getByRole('button', { name: 'Remove' })).toBeFocused();
  const calls = await invokeLog(page);
  expect(calls.filter((command) => command === 'workspace_remove')).toEqual([]);
});

async function checkContrast(control: Locator) {
  const [fg, bg] = await control.evaluate(async (button) => {
    await Promise.all(button.getAnimations().map((animation) => animation.finished));
    // Canvas normalizes rgb() and color-mix() to the hex helper's sRGB input.
    const ctx = document.createElement('canvas').getContext('2d')!;
    const hex = (color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const bytes = ctx.getImageData(0, 0, 1, 1).data.slice(0, 3);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    };
    const style = getComputedStyle(button);
    return [hex(style.color), hex(style.backgroundColor)];
  });
  expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
}

for (const theme of ['light', 'dark'] as const) {
  test(`remove keeps its filled danger style on hover and press (${theme})`, async ({ page }) => {
    await installFakeBridge(page, { theme });
    await page.goto('/#/settings/workspaces');
    await page.getByRole('button', { name: 'Remove' }).click();
    const remove = page.getByRole('dialog').getByRole('button', { name: 'Remove' });
    await checkContrast(remove);
    await remove.hover();
    await checkContrast(remove);
    await page.mouse.down();
    await checkContrast(remove);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });
  test(`primary action keeps an opaque readable fill (${theme})`, async ({ page }) => {
    await installFakeBridge(page, { theme, active: false });
    await page.goto('/#/w/missing/list');
    await page.locator('#workspace-path').fill('/repo/example');
    const add = page.locator('button[type="submit"]');
    await expect(add).toBeEnabled();
    await checkContrast(add);
    await add.hover();
    await checkContrast(add);
    await expect(add).toHaveCSS('opacity', '1');
    await page.mouse.down();
    await checkContrast(add);
    await expect(add).toHaveCSS('opacity', '1');
    await page.mouse.move(0, 0);
    await page.mouse.up();
  });
}
