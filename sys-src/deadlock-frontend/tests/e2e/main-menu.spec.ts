import { test, expect } from '@playwright/test'

test('Hauptmenü zeigt alle Spielmodus-Buttons', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /local/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /multiplayer/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /extras/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /leaderboard/i })).toBeVisible()
})
