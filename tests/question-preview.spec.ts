import { expect, test } from './support/fixtures';
import { interactiveScenarios } from '../src/interactiveScenarios';

test('本機測試入口可逐題確認全部變體，也可選題回看和重測', async ({ page }) => {
  await page.goto('/dev/questions');
  const selector = page.getByLabel('選擇題目');
  await expect(selector.locator('option')).toHaveCount(interactiveScenarios.length);
  for (const scenario of interactiveScenarios) {
    await expect(page.getByRole('heading', { name: scenario.title, exact: true })).toBeVisible();
    await page.getByRole('button', { name: '目前無法決定', exact: true }).click();
    await page.getByRole('button', { name: '確認答案', exact: true }).click();
  }
  await expect(page.getByRole('status').filter({ hasText: '全部題目都已測完' })).toBeVisible();
  await selector.selectOption('0');
  await expect(page.getByRole('status').filter({ hasText: '已確認：目前無法決定' })).toBeVisible();
  await page.getByRole('button', { name: '重測這題', exact: true }).click();
  await expect(page.getByRole('button', { name: '確認答案', exact: true })).toBeDisabled();
  await expect(page.getByRole('status').filter({ hasText: '全部題目都已測完' })).toHaveCount(0);
});
