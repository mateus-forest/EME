import { expect, test } from "@playwright/test"

// Public presentation tests only. APIs are intercepted: no accounts, writes or analytics.
const rooms = [
  ["Clientes", "Cada cliente com o que procura"],
  ["Agenda", "Visitas e retornos do dia"],
  ["Negócios", "Propostas e contratos"],
  ["Imóveis", "Sua carteira com fotos"],
  ["Catálogo", "Um link com seus imóveis"],
] as const

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)) throw new Error("Local preview only")
  await page.route("**/api/**", route => route.fulfill({ status: 401, json: { error: "Teste de interface isolado" } }))
})

for (const width of [320, 375, 390, 430, 768, 1440]) {
  test(`premium landing, navigation, floor plan and layout at ${width}px`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", error => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Da visita à chave.")
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(await page.locator('img[src*="hero-b"]').first().evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    const nav = page.getByRole("navigation")
    await expect(nav.getByRole("link", { name: "Planos" })).toHaveCount(0)
    await expect(nav.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login")
    await expect(nav.getByRole("link", { name: "Criar conta" })).toHaveAttribute("href", "/cadastro")
    if (width >= 768) await expect(nav.getByRole("link", { name: "Marketplace" })).toHaveAttribute("href", "/imoveis")
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Conhecer o Marketplace" })).toHaveAttribute("href", "/imoveis")
    for (const link of await nav.getByRole("link").all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    for (const [name, text] of rooms) {
      const room = page.getByRole("button", { name, exact: true })
      await room.focus(); await page.keyboard.press("Enter")
      await expect(room).toHaveAttribute("aria-pressed", "true")
      await expect(page.locator('[aria-live="polite"]')).toContainText(text)
    }
    await page.screenshot({ path: `.qa-audit-tmp/premium-landing-20261129/landing-${width}.png`, fullPage: true })
    expect(errors).toEqual([])
  })
}

test("access pages remain reachable and preview stays non-indexable", async ({ page }) => {
  await page.goto("/")
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)
  await page.getByRole("navigation").getByRole("link", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('input[type="password"]').first()).toBeVisible()
  await page.goto("/")
  await page.getByRole("navigation").getByRole("link", { name: "Criar conta" }).click()
  await expect(page).toHaveURL(/\/cadastro$/)
  await expect(page.locator('input[type="email"]').first()).toBeVisible()
})
test("cadastro preserva obrigatoriedade e validação sem criar usuário", async ({ page }) => {
  let submissions = 0
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/auth/register") submissions++
  })
  await page.goto("/cadastro")
  const signup = page.locator('.eme-integrated-auth[data-auth-page="cadastro"]')
  await expect(signup).toBeVisible()
  await expect(signup).toHaveAttribute("data-auth-ready", "true")
  await signup.getByRole("button", { name: "Continuar", exact: true }).click()
  expect(await signup.locator("form").evaluate(element => (element as HTMLFormElement).checkValidity())).toBe(false)
  await signup.getByLabel("Nome completo", { exact: true }).fill("Visitante de teste")
  await signup.getByLabel("E-mail profissional", { exact: true }).fill("landing-test@example.invalid")
  await signup.getByLabel("Crie uma senha", { exact: true }).fill("ApenasTeste123!")
  await signup.getByLabel("Confirmar senha", { exact: true }).fill("OutraSenha123!")
  await signup.getByRole("button", { name: "Continuar", exact: true }).click()
  await expect(signup.getByText("As senhas não coincidem.", { exact: true })).toBeVisible()
  expect(submissions).toBe(0)
})


test("login e cadastro existentes abrem, alternam e fecham para a nova home", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  const root = page.locator("main")
  await page.getByRole("navigation").getByRole("link", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/login$/)
  const login = page.locator('.eme-integrated-auth[data-auth-page="login"]')
  await expect(login).toBeVisible()
  await expect(login).toHaveAttribute("data-auth-ready", "true")
  await expect(login.getByRole("button", { name: "Email e senha", exact: true })).toBeVisible()
  await expect(login.getByRole("button", { name: "Entrar com PIN", exact: true })).toBeVisible()
  await login.locator('.mode-switch a[href="/cadastro"]').click()
  await expect(page).toHaveURL(/\/cadastro$/)
  const signup = page.locator('.eme-integrated-auth[data-auth-page="cadastro"]')
  await expect(signup).toBeVisible()
  await expect(signup).toHaveAttribute("data-auth-ready", "true")
  await expect(signup.getByLabel("Nome completo")).toBeVisible()
  await signup.getByRole("link", { name: "Voltar ao início", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(root).toBeVisible()
  await page.getByRole("link", { name: "Criar conta grátis", exact: true }).first().click()
  await expect(signup).toBeVisible()
  await expect(signup).toHaveAttribute("data-auth-ready", "true")
  await page.keyboard.press("Escape")
  await expect(root).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("")
  await page.getByRole("navigation").getByRole("link", { name: "Entrar" }).click()
  await expect(login).toBeVisible()
  await expect(login).toHaveAttribute("data-auth-ready", "true")
  await login.getByRole("link", { name: "Voltar ao início", exact: true }).click()
  await expect(root).toBeVisible()
})
