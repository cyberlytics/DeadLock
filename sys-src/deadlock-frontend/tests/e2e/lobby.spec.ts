/**
 * Integration test: US7 Online-Multiplayer-Lobby
 *
 * Requires:
 *   - Frontend dev server running on http://localhost:5173
 *   - Backend running on http://localhost:3000 (or via Docker Compose)
 *
 * Run: npx playwright test tests/e2e/lobby.spec.ts
 *   or: docker compose up && npx playwright test
 */
import { test, expect, Browser, BrowserContext, Page } from '@playwright/test'

const CODE_RE = /^[A-Z0-9]{6}$/

async function openMultiplayerModal(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /multiplayer/i }).click()
  await expect(page.locator('.modal-title').filter({ hasText: 'Multiplayer' })).toBeVisible()
}

// The create-room flow is now two steps: navigate to the form, then submit.
async function createRoom(page: Page) {
  await page.locator('.modal-action-teal').filter({ hasText: 'Raum erstellen' }).click()
  await page.locator('.code-submit').click()
}

test.describe('US7 Online-Multiplayer-Lobby – two-browser integration', () => {
  let ctxA: BrowserContext
  let ctxB: BrowserContext
  let pageA: Page
  let pageB: Page

  test.beforeEach(async ({ browser }: { browser: Browser }) => {
    ctxA = await browser.newContext()
    ctxB = await browser.newContext()
    pageA = await ctxA.newPage()
    pageB = await ctxB.newPage()
  })

  test.afterEach(async () => {
    await ctxA.close()
    await ctxB.close()
  })

  test('full lobby lifecycle: create → join → both ready → match-start', async () => {
    // Step 1 & 2: Browser A opens the game and navigates to main menu
    await openMultiplayerModal(pageA)

    // Step 2: Browser A creates a lobby (navigate to form, then submit)
    await createRoom(pageA)

    // Step 3: Browser A sees a 6-character lobby code
    const codeEl = pageA.locator('.lobby-code-display')
    await expect(codeEl).toBeVisible({ timeout: 5000 })
    const lobbyCode = await codeEl.textContent()
    expect(lobbyCode?.trim()).toMatch(CODE_RE)

    // Step 4 & 5: Browser B opens the game and enters the code
    await openMultiplayerModal(pageB)
    await pageB.locator('.code-input').fill(lobbyCode!.trim())
    await pageB.getByRole('button', { name: /raum beitreten/i }).click()

    // Step 6: Browser A sees in real-time that Browser B joined (2/2 players)
    await expect(pageA.getByText('2/2')).toBeVisible({ timeout: 5000 })

    // Step 7: Browser B sees the correct lobby status
    await expect(pageB.getByText('Warteraum')).toBeVisible({ timeout: 5000 })
    await expect(pageB.getByText('2/2')).toBeVisible({ timeout: 5000 })

    // Step 8: Browser A sets Ready
    await pageA.getByRole('button', { name: /bereit/i }).click()

    // Step 9: Browser B sets Ready
    await pageB.getByRole('button', { name: /bereit/i }).click()

    // Steps 10 & 11: Both browsers receive match-start and navigate to /game
    await expect(pageA).toHaveURL(/\/game/, { timeout: 8000 })
    await expect(pageB).toHaveURL(/\/game/, { timeout: 8000 })

    // Verify both have online mode in the URL
    expect(pageA.url()).toContain('mode=online')
    expect(pageB.url()).toContain('mode=online')
  })

  test('shows error for non-existent lobby code', async () => {
    await openMultiplayerModal(pageA)
    await pageA.locator('.code-input').fill('ZZZ999')
    await pageA.getByRole('button', { name: /raum beitreten/i }).click()

    // Should show an error (either format error or server-side lobby-not-found)
    await expect(pageA.locator('.lobby-error-msg')).toBeVisible({ timeout: 5000 })
  })

  test('shows error for invalid code format', async () => {
    await openMultiplayerModal(pageA)
    // Fill with only 3 chars — fails format check before any socket call
    await pageA.locator('.code-input').fill('ABC')
    await pageA.getByRole('button', { name: /raum beitreten/i }).click()

    await expect(pageA.locator('.lobby-error-msg')).toBeVisible({ timeout: 3000 })
  })

  test('lobby-full: third player gets error', async () => {
    // Create lobby with A
    await openMultiplayerModal(pageA)
    await createRoom(pageA)
    const codeEl = pageA.locator('.lobby-code-display')
    await expect(codeEl).toBeVisible({ timeout: 5000 })
    const lobbyCode = await codeEl.textContent()

    // B joins
    await openMultiplayerModal(pageB)
    await pageB.locator('.code-input').fill(lobbyCode!.trim())
    await pageB.getByRole('button', { name: /raum beitreten/i }).click()
    await expect(pageB.getByText('2/2')).toBeVisible({ timeout: 5000 })

    // C (third context) tries to join
    const ctxC = await pageA.context().browser()!.newContext()
    const pageC = await ctxC.newPage()
    await openMultiplayerModal(pageC)
    await pageC.locator('.code-input').fill(lobbyCode!.trim())
    await pageC.getByRole('button', { name: /raum beitreten/i }).click()
    await expect(pageC.locator('.lobby-error-msg')).toBeVisible({ timeout: 5000 })
    await ctxC.close()
  })
})
