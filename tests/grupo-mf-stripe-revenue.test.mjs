// Rodar: node --test tests/grupo-mf-stripe-revenue.test.mjs
// (Node 22: acrescente --experimental-strip-types)
import assert from "node:assert/strict"
import test from "node:test"

import {
  computeStripeRevenue,
  isLiveStripeKey,
  monthlyAmountCents,
  STRIPE_REVENUE_MAX_OBJECTS,
} from "../lib/grupo-mf-stripe-revenue.ts"
import { collectGrupoMfMetrics, GrupoMfMetricUnavailable } from "../lib/grupo-mf-report.ts"

const MONTH_START = new Date("2026-12-01T03:00:00.000Z")
const IN_MONTH = Math.floor(new Date("2026-12-03T12:00:00.000Z").getTime() / 1000)
const LAST_MONTH = Math.floor(new Date("2026-11-20T12:00:00.000Z").getTime() / 1000)

async function* from(items) {
  for (const item of items) yield item
}

const price = (unit_amount, interval = "month", interval_count = 1, currency = "brl") => ({
  currency,
  unit_amount,
  recurring: interval ? { interval, interval_count } : null,
})
const sub = (status, items, livemode = true) => ({
  status,
  livemode,
  items: { data: items.map(([p, quantity]) => ({ price: p, quantity })), has_more: false },
})
const charge = (amount, { refunded = 0, created = IN_MONTH, status = "succeeded", livemode = true, currency = "brl" } = {}) => ({
  status,
  paid: status === "succeeded",
  livemode,
  currency,
  amount,
  amount_captured: amount,
  amount_refunded: refunded,
  created,
})

test("só chave de produção conta receita", () => {
  assert.equal(isLiveStripeKey("sk_live_abc"), true)
  assert.equal(isLiveStripeKey("rk_live_abc"), true)
  assert.equal(isLiveStripeKey("sk_test_abc"), false)
  assert.equal(isLiveStripeKey(undefined), false)
  assert.equal(isLiveStripeKey(""), false)
})

test("converte intervalos para valor mensal", () => {
  assert.equal(monthlyAmountCents(price(9900), 1), 9900)
  assert.equal(monthlyAmountCents(price(9900), 2), 19800)
  assert.equal(monthlyAmountCents(price(118800, "year"), 1), 9900)
  assert.equal(monthlyAmountCents(price(29700, "month", 3), 1), 9900)
  assert.equal(monthlyAmountCents(price(9900, null), 1), 0, "preço avulso não é recorrente")
  assert.equal(monthlyAmountCents(price(9900, "month", 1, "usd"), 1), 0, "só BRL")
  assert.equal(monthlyAmountCents({ ...price(0), unit_amount: null }, 1), 0)
})

test("MRR soma ativas e em atraso, sem trial, canceladas ou teste", async () => {
  const reader = {
    subscriptions: () =>
      from([
        sub("active", [[price(9900), 1], [price(1990), 2]]),
        sub("past_due", [[price(118800, "year"), 1]]),
        sub("trialing", [[price(9900), 1]]),
        sub("canceled", [[price(9900), 1]]),
        sub("active", [[price(9900), 1]], false),
      ]),
    charges: () => from([]),
  }
  const metrics = await computeStripeRevenue(reader, MONTH_START)
  assert.equal(metrics.mrrCents, 9900 + 3980 + 9900)
})

test("receita reconhecida: pago menos estorno, total e do mês", async () => {
  const reader = {
    subscriptions: () => from([]),
    charges: () =>
      from([
        charge(9900),
        charge(4900, { refunded: 4900 }),
        charge(19900, { refunded: 5000, created: LAST_MONTH }),
        charge(9900, { status: "failed" }),
        charge(9900, { livemode: false }),
        charge(9900, { currency: "usd" }),
      ]),
  }
  const metrics = await computeStripeRevenue(reader, MONTH_START)
  assert.equal(metrics.recognizedRevenueCents, 9900 + 0 + 14900)
  assert.equal(metrics.recognizedRevenueMonthCents, 9900)
})

test("assinatura com itens além da primeira página falha em vez de somar parcial", async () => {
  const reader = {
    subscriptions: () => from([{ ...sub("active", [[price(9900), 1]]), items: { data: [], has_more: true } }]),
    charges: () => from([]),
  }
  await assert.rejects(computeStripeRevenue(reader, MONTH_START), { name: "StripeRevenueError" })
})

test("leitura acima do teto falha", async () => {
  async function* many() {
    for (let i = 0; i <= STRIPE_REVENUE_MAX_OBJECTS; i++) yield charge(1)
  }
  await assert.rejects(computeStripeRevenue({ subscriptions: () => from([]), charges: many }, MONTH_START), {
    name: "StripeRevenueError",
  })
})

test("métrica indisponível é omitida sem derrubar as outras", async () => {
  const metrics = await collectGrupoMfMetrics({
    accounts: async () => 3,
    mrrCents: async () => {
      throw new GrupoMfMetricUnavailable("Stripe sem chave de produção")
    },
  })
  assert.deepEqual(metrics, { accounts: 3 })
})
