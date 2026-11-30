import { expect, test } from "@playwright/test"

import { loginAsBroker } from "./helpers/auth"

test.describe("COS Launch — layout", () => {
  test.skip(process.env.COS_LAUNCH_LAYOUT_SMOKE !== "true", "Executa a validação visual somente quando solicitado.")

  test("mantém chat, saúde e composer proporcionais no desktop e mobile", async ({ page }) => {
    test.setTimeout(90_000)
    const consoleErrors: string[] = []
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await loginAsBroker(page)

    await expect(page.getByRole("heading", { name: /Olá,/ })).toBeVisible()
    await expect(page.getByText("Comece por uma das perguntas abaixo ou escreva do seu jeito.")).toBeVisible()
    await expect(page.getByText("Saúde da operação")).toBeVisible()
    await expect(page.getByRole("button", { name: "Meus imóveis", exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Cadastrar cliente", exact: true })).toBeVisible()

    const healthBox = await page.getByText("Saúde da operação").locator("../..").boundingBox()
    expect(healthBox?.width ?? 999).toBeLessThanOrEqual(250)

    const conversationHistory = page.getByRole("button", { name: "Conversas", exact: true })
    await expect(conversationHistory).toHaveAttribute("aria-expanded", "false")
    await conversationHistory.click()
    await expect(page.getByPlaceholder("Buscar conversas")).toBeVisible()
    await conversationHistory.click()
    await expect(page.getByPlaceholder("Buscar conversas")).toHaveCount(0)

    await page.getByRole("button", { name: "Ver detalhes", exact: true }).click()
    await expect(page.getByText("Financeiro", { exact: true })).toBeVisible()
    await page.getByRole("button", { name: "Ocultar detalhes", exact: true }).click()

    const composerDockStyle = await page.getByTestId("cos-composer-dock").evaluate((element) => ({
      backgroundColor: getComputedStyle(element).backgroundColor,
      borderTopWidth: getComputedStyle(element).borderTopWidth,
    }))
    expect(composerDockStyle.backgroundColor).toBe("rgba(0, 0, 0, 0)")
    expect(composerDockStyle.borderTopWidth).toBe("0px")

    await page.getByRole("button", { name: "Abrir menu de ações do COS" }).click()
    await expect(page.getByText("Nova conversa", { exact: true }).last()).toBeVisible()
    await expect(page.getByText("Criar", { exact: true }).last()).toBeVisible()
    await expect(page.getByText("Consultar", { exact: true }).last()).toBeVisible()
    await expect(page.getByText("Ajuda", { exact: true }).last()).toBeVisible()
    await expect(page.getByText("Anexar", { exact: true }).last()).toBeVisible()
    await expect(page.getByText("Múltiplos arquivos", { exact: true })).toHaveCount(0)
    await expect(page.getByText("Vídeo", { exact: true })).toHaveCount(0)
    await page.screenshot({ path: "test-results/cos-launch-layout-desktop.png", fullPage: true })

    await page.keyboard.press("Escape")
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole("button", { name: "Ver detalhes da saúde da operação" })).toBeVisible()
    await expect(page.getByPlaceholder("Fale com o COS...")).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    await page.screenshot({ path: "test-results/cos-launch-layout-mobile.png", fullPage: true })
    expect(consoleErrors).toEqual([])
  })
})
