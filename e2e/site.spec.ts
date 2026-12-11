import { expect, test, type Page } from '@playwright/test'

const money = { amount: 12_000, currency: 'XOF' }
const isEnglish = (headers: Record<string, string>) => headers['accept-language'] === 'en'

/** API simulée, bilingue comme la vraie : les textes dépendent de l'en-tête Accept-Language. */
async function mockApi(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1', '')
    const en = isEnglish(request.headers())
    const card = {
      id: 1, slug: 'casquette-test', name: en ? 'Test cap' : 'Casquette test', price: money, category: en ? 'Caps' : 'Casquettes',
      exclusive: true, available: true, collections: [], colors: [{ id: 1, code: 'BLACK', name: en ? 'Black' : 'Noir', hex: '#111111' }],
    }
    const bodies: Record<string, unknown> = {
      '/home': { hero: { type: 'IMAGE' }, collections: [], exclusives: [card], latest: [card], philosophy: { body: en ? 'A mindset.' : 'Une mentalité.' } },
      '/catalog/facets': { categories: [{ id: 1, slug: 'casquettes', name: card.category }], collections: [], colors: card.colors, sizes: [] },
      '/catalog/products': { content: [card], page: { number: 0, size: 12, totalElements: 1, totalPages: 1 } },
      '/catalog/products/casquette-test': {
        ...card, category: { id: 1, slug: 'casquettes', name: card.category }, garmentType: { code: 'CAP', name: card.category }, media: [],
        sizes: [{ id: 1, label: 'UNIQUE' }], variants: [{ id: 7, sku: 'T', colorId: 1, sizeId: 1, price: money, available: true, stockLevel: 'IN_STOCK' }],
      },
      '/content/settings': { 'contact.name': 'Malick Zan', 'contact.phone': '+226 64 28 72 23', 'contact.city': 'Ouagadougou', 'contact.country': 'BF', 'contact.areas': 'Ouaga 2000,Zone 1' },
      '/checkout/quote': { currency: 'XOF', lines: [{ index: 0, kind: 'PRODUCT', name: card.name, detail: `${card.colors[0]?.name} · UNIQUE`, unitPrice: money, quantity: 1, total: money, available: true }] },
    }
    if (path === '/auth/login') return route.fulfill({ status: 401, json: { status: 401, code: 'auth.invalid-credentials', detail: 'Invalid e-mail or password.' } })
    return path in bodies ? route.fulfill({ json: bodies[path] }) : route.fulfill({ status: 404, json: { status: 404, code: 'not-found' } })
  })
}

const loaderGone = (page: Page) => expect(page.locator('#nc-loader')).toHaveCount(0)
const english = (page: Page) => page.getByRole('button', { name: 'Show the site in English' }).first().click()

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test('le loader affiche une progression puis laisse place au site, sans erreur', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await loaderGone(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('aria-label', /CLASSIQUE/)
  expect(errors).toEqual([])
})

test('tout le site bascule en anglais sans rechargement', async ({ page }) => {
  await page.goto('/shop')
  await loaderGone(page)
  await expect(page.getByText('Casquette test')).toBeVisible()
  await english(page)
  await expect(page.getByText('Test cap')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle(/^Shop/)
})

test('ajouter un article : le panier le garde et le traduit', async ({ page }) => {
  await page.goto('/shop/casquette-test')
  await loaderGone(page)
  await page.getByRole('button', { name: 'AJOUTER AU PANIER' }).click()
  await expect(page.getByRole('dialog').getByText('Casquette test')).toBeVisible()
  await page.goto('/panier')
  await loaderGone(page)
  await expect(page.locator('main').getByText('Casquette test')).toBeVisible()
  await english(page)
  await expect(page.locator('main').getByText('Test cap')).toBeVisible()
})

test('la page contact donne les bonnes coordonnées', async ({ page }) => {
  await page.goto('/contact')
  await loaderGone(page)
  await expect(page.getByRole('link', { name: '+226 64 28 72 23' })).toHaveAttribute('href', 'tel:+22664287223')
  await expect(page.getByRole('link', { name: 'Écrire sur WhatsApp' })).toHaveAttribute('href', /wa\.me\/22664287223/)
  await expect(page.getByText('Malick Zan')).toBeVisible()
})

test('une erreur de connexion est expliquée en français', async ({ page }) => {
  await page.goto('/compte')
  await loaderGone(page)
  await page.getByLabel('E-mail').fill('client@example.com')
  await page.getByLabel('Mot de passe').fill('mauvais-mot-de-passe')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect.')
})

test('une adresse inconnue affiche la page 404 du site', async ({ page }) => {
  await page.goto('/nexiste-pas')
  await loaderGone(page)
  await expect(page.getByRole('link', { name: "Retour à l'accueil" })).toBeVisible()
})
