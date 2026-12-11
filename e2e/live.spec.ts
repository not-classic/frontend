import { expect, test } from '@playwright/test'

/** Vérification d'un site EN LIGNE (après chaque déploiement Vercel) : pages, redirections vers l'API, en-têtes. */
test('le site en ligne répond et joint l’API', async ({ page, request }) => {
  // Offre gratuite : l'API en veille met une à deux minutes à se réveiller
  test.setTimeout(240_000)
  await expect(async () => {
    const response = await request.get('/api/v1/home', { timeout: 110_000 })
    expect(response.status()).toBe(200)
    expect(await response.json()).toHaveProperty('collections')
  }).toPass({ timeout: 200_000 })

  const response = await page.goto('/shop')
  expect(response?.status()).toBe(200)
  expect(response?.headers()['x-content-type-options']).toBe('nosniff')
  await expect(page.locator('#nc-loader')).toHaveCount(0, { timeout: 20_000 })
  await expect(page.locator('main a[href^="/shop/"]').first()).toBeVisible({ timeout: 20_000 })
})
