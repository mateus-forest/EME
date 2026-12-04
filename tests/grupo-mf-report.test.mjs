// Rodar: node --test tests/grupo-mf-report.test.mjs
// (Node 22: acrescente --experimental-strip-types)
import assert from "node:assert/strict"
import test from "node:test"
import { Buffer } from "node:buffer"
import { readFile } from "node:fs/promises"
import { URL } from "node:url"

import {
  collectGrupoMfMetrics,
  handleGrupoMfReportRequest,
  isGrupoMfBearerValid,
  isMissingTableError,
  startOfMonthSaoPaulo,
} from "../lib/grupo-mf-report.ts"

const KEY = "k".repeat(40)
const NOW = new Date("2026-12-02T15:00:00.000Z")

function fakeSource(values = { accounts: 12, leads: 340, mrrCents: 0 }) {
  const calls = []
  const source = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      async () => {
        calls.push(key)
        if (value instanceof Error) throw value
        return value
      },
    ]),
  )
  return { source, calls }
}

function request(overrides = {}) {
  const { source, calls } = fakeSource(overrides.values)
  let sourceBuilt = 0
  return {
    calls,
    sourceBuilt: () => sourceBuilt,
    input: {
      method: "GET",
      authorization: `Bearer ${KEY}`,
      configuredKey: KEY,
      now: () => NOW,
      loadSource: () => {
        sourceBuilt += 1
        return source
      },
      ...overrides.input,
    },
  }
}

test("rota fechada sem chave ou com chave curta: 503 sem tocar nos dados", async () => {
  for (const configuredKey of [undefined, "", "curta-demais", "x".repeat(31)]) {
    const r = request({ input: { configuredKey } })
    const res = await handleGrupoMfReportRequest(r.input)
    assert.equal(res.status, 503)
    assert.equal(res.headers["Cache-Control"], "no-store")
    assert.equal(r.sourceBuilt(), 0)
    assert.deepEqual(r.calls, [])
  }
})

test("bearer ausente ou errado: 401 sem consultar", async () => {
  for (const authorization of [null, "", KEY, `Basic ${KEY}`, `Bearer ${KEY}x`, `Bearer ${"j".repeat(40)}`, "Bearer "]) {
    const r = request({ input: { authorization } })
    const res = await handleGrupoMfReportRequest(r.input)
    assert.equal(res.status, 401, String(authorization))
    assert.equal(res.headers["Cache-Control"], "no-store")
    assert.equal(r.sourceBuilt(), 0)
  }
})

test("só GET: outros métodos recebem 405 sem consultar", async () => {
  for (const method of ["POST", "HEAD", "DELETE"]) {
    const r = request({ input: { method } })
    const res = await handleGrupoMfReportRequest(r.input)
    assert.equal(res.status, 405)
    assert.equal(r.sourceBuilt(), 0)
  }
})

test("comparação do bearer tolera tamanhos diferentes sem lançar", () => {
  assert.equal(isGrupoMfBearerValid(`Bearer ${KEY}`, KEY), true)
  assert.equal(isGrupoMfBearerValid(`bearer   ${KEY}  `, KEY), true)
  assert.equal(isGrupoMfBearerValid("Bearer abc", KEY), false)
  assert.equal(isGrupoMfBearerValid(`Bearer ${"é".repeat(40)}`, KEY), false)
})

test("200 com o formato exato e apenas inteiros", async () => {
  const r = request()
  const res = await handleGrupoMfReportRequest(r.input)
  assert.equal(res.status, 200)
  assert.equal(res.headers["Cache-Control"], "no-store")
  assert.deepEqual(Object.keys(res.body), ["version", "source", "capturedAt", "metrics"])
  assert.equal(res.body.version, 1)
  assert.equal(res.body.source, "EME · API")
  assert.equal(res.body.capturedAt, NOW.toISOString())
  assert.deepEqual(res.body.metrics, { accounts: 12, leads: 340, mrrCents: 0 })
  for (const value of Object.values(res.body.metrics)) assert.ok(Number.isSafeInteger(value) && value >= 0)
  assert.ok(Buffer.byteLength(JSON.stringify(res.body)) <= 12 * 1024)
})

test("valores que não são inteiros não negativos viram 500 (nada de dado pessoal ou inventado)", async () => {
  for (const bad of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2, "joao@exemplo.com", null, { nome: "Fulano" }]) {
    const r = request({ values: { accounts: 1, leads: bad } })
    const res = await handleGrupoMfReportRequest(r.input)
    assert.equal(res.status, 500, String(bad))
    assert.ok(!JSON.stringify(res.body).includes("exemplo"))
    assert.ok(!("metrics" in res.body))
  }
})

test("chaves de métrica fora do padrão camelCase são recusadas", async () => {
  await assert.rejects(collectGrupoMfMetrics({ "e-mail": async () => 1 }))
})

test("tabela inexistente: a métrica é omitida e as demais saem", async () => {
  const missingPrisma = Object.assign(new Error("tabela não existe"), { code: "P2021" })
  const missingPg = Object.assign(new Error("relation does not exist"), { code: "42P01" })
  const missingAdapter = Object.assign(new Error("adapter"), {
    code: "P2010",
    meta: { driverAdapterError: { cause: { kind: "TableDoesNotExist" } } },
  })
  const r = request({ values: { accounts: 5, leads: missingPrisma, properties: missingPg, aiRuns: missingAdapter } })
  const res = await handleGrupoMfReportRequest(r.input)
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.metrics, { accounts: 5 })
  assert.equal(isMissingTableError(new Error("timeout")), false)
})

test("nenhuma métrica calculável: 500", async () => {
  const missing = Object.assign(new Error("x"), { code: "P2021" })
  const r = request({ values: { accounts: missing } })
  const res = await handleGrupoMfReportRequest(r.input)
  assert.equal(res.status, 500)
})

test("outros erros propagam como 500, sem zeros falsos", async () => {
  const r = request({ values: { accounts: 3, leads: new Error("connection refused") } })
  const res = await handleGrupoMfReportRequest(r.input)
  assert.equal(res.status, 500)
  assert.ok(!("metrics" in res.body))
})

test("início do mês no horário de São Paulo", () => {
  assert.equal(startOfMonthSaoPaulo(NOW).toISOString(), "2026-12-01T03:00:00.000Z")
  // 01/12 às 01h UTC ainda é 30/11 em São Paulo.
  assert.equal(startOfMonthSaoPaulo(new Date("2026-12-01T01:00:00.000Z")).toISOString(), "2026-11-01T03:00:00.000Z")
})

test("a rota não seleciona campos pessoais e só usa count/aggregate", async () => {
  const route = await readFile(new URL("../app/api/grupo-mf/relatorio/route.ts", import.meta.url), "utf8")
  assert.doesNotMatch(route, /\bselect\s*:/)
  assert.doesNotMatch(route, /findMany|findFirst|findUnique|\$queryRaw/)
  assert.match(route, /export const dynamic = "force-dynamic"/)
  const proxy = await readFile(new URL("../proxy.ts", import.meta.url), "utf8")
  assert.doesNotMatch(proxy, /grupo-mf/, "proxy.ts não deve interceptar a rota do relatório")
})
