import { test, expect } from '@playwright/test'

test('Hauptmenü zeigt alle Modi-Links', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Singleplayer')).toBeVisible()
  await expect(page.getByText('Lokales Match')).toBeVisible()
  await expect(page.getByText('Online-Match')).toBeVisible()
  await expect(page.getByText('Rangliste')).toBeVisible()
})
