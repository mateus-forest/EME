/**
 * Receita das assinaturas do EME lida do Stripe, para o relatório do Grupo MF.
 *
 * Módulo puro (sem Next, sem Prisma e sem o pacote `stripe`): recebe um leitor
 * mínimo com listas paginadas, para ser testado com `node --test` e fonte falsa.
 * A rota injeta o cliente Stripe real em modo somente leitura.
 *
 * Métricas (todas em centavos de BRL, inteiros):
 * - `mrrCents`: soma das assinaturas ativas ou em atraso (`active`, `past_due`),
 *   pelo preço de tabela de cada item × quantidade, convertido para o mês.
 *   Trial não entra (ainda não paga). Descontos de cupom não são abatidos —
 *   o painel do grupo rotula a métrica como "preço de tabela".
 * - `recognizedRevenueCents`: tudo o que entrou de fato: cobranças pagas
 *   (`succeeded`) menos o que foi estornado. Inclui mensalidades e pacotes extras.
 * - `recognizedRevenueMonthCents`: o mesmo, só para cobranças do mês corrente
 *   (horário de São Paulo).
 *
 * Só contamos dinheiro real: chave de teste, cobranças de teste e moedas que
 * não sejam BRL ficam de fora. Se o Stripe não estiver configurado com uma
 * chave de produção, as métricas são omitidas (nunca zeros inventados).
 */

export type StripeRevenuePrice = {
  currency: string
  unit_amount: number | null
  recurring: { interval: string; interval_count: number } | null
}
export type StripeRevenueSubscription = {
  status: string
  livemode: boolean
  items: { data: Array<{ quantity?: number | null; price: StripeRevenuePrice }>; has_more?: boolean }
}
export type StripeRevenueCharge = {
  status: string
  paid: boolean
  livemode: boolean
  currency: string
  amount: number
  amount_captured: number
  amount_refunded: number
  created: number
}

/** Leitor mínimo: só listagens, nada que crie ou altere recursos no Stripe. */
export type StripeRevenueReader = {
  subscriptions: () => AsyncIterable<StripeRevenueSubscription>
  charges: () => AsyncIterable<StripeRevenueCharge>
}

export type StripeRevenueMetrics = {
  mrrCents: number
  recognizedRevenueCents: number
  recognizedRevenueMonthCents: number
}

/** Teto de objetos lidos por lista; acima disso preferimos falhar a mostrar parcial. */
export const STRIPE_REVENUE_MAX_OBJECTS = 20_000
const MRR_STATUSES = new Set(["active", "past_due"])
const CURRENCY = "brl"

export class StripeRevenueError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "StripeRevenueError"
  }
}

/** Só chaves de produção (secretas ou restritas) contam receita. */
export function isLiveStripeKey(key: string | undefined | null): boolean {
  return typeof key === "string" && /^(sk|rk)_live_/.test(key)
}

/** Valor mensal de um preço recorrente; preço avulso ou sem valor não conta. */
export function monthlyAmountCents(price: StripeRevenuePrice, quantity: number): number {
  if (!price.recurring || price.unit_amount == null || price.currency.toLowerCase() !== CURRENCY) return 0
  const count = Math.max(1, price.recurring.interval_count || 1)
  const total = price.unit_amount * Math.max(0, quantity)
  switch (price.recurring.interval) {
    case "month":
      return total / count
    case "year":
      return total / (12 * count)
    case "week":
      return (total * 52) / (12 * count)
    case "day":
      return (total * 365) / (12 * count)
    default:
      return 0
  }
}

async function eachLimited<T>(iterable: AsyncIterable<T>, visit: (item: T) => void) {
  let seen = 0
  for await (const item of iterable) {
    if (++seen > STRIPE_REVENUE_MAX_OBJECTS) throw new StripeRevenueError("Limite de leitura do Stripe excedido")
    visit(item)
  }
}

export async function computeStripeRevenue(reader: StripeRevenueReader, monthStart: Date): Promise<StripeRevenueMetrics> {
  let mrr = 0
  await eachLimited(reader.subscriptions(), (subscription) => {
    if (!subscription.livemode || !MRR_STATUSES.has(subscription.status)) return
    // A listagem traz até 10 itens por assinatura; o EME usa 1 plano + poucos extras.
    if (subscription.items.has_more) throw new StripeRevenueError("Assinatura com itens além da primeira página")
    for (const item of subscription.items.data) mrr += monthlyAmountCents(item.price, item.quantity ?? 1)
  })

  const monthStartSeconds = Math.floor(monthStart.getTime() / 1000)
  let recognized = 0
  let recognizedMonth = 0
  await eachLimited(reader.charges(), (charge) => {
    if (!charge.livemode || !charge.paid || charge.status !== "succeeded") return
    if (charge.currency.toLowerCase() !== CURRENCY) return
    const net = Math.max(0, (charge.amount_captured ?? charge.amount) - (charge.amount_refunded ?? 0))
    recognized += net
    if (charge.created >= monthStartSeconds) recognizedMonth += net
  })

  return {
    mrrCents: Math.round(mrr),
    recognizedRevenueCents: recognized,
    recognizedRevenueMonthCents: recognizedMonth,
  }
}
