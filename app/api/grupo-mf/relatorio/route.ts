import { NextResponse } from "next/server"

import {
  daysAgo,
  GrupoMfMetricUnavailable,
  handleGrupoMfReportRequest,
  startOfMonthSaoPaulo,
  type GrupoMfMetricSource,
} from "@/lib/grupo-mf-report"
import { getStripeEnv } from "@/lib/env.server"
import {
  computeStripeRevenue,
  isLiveStripeKey,
  type StripeRevenueMetrics,
  type StripeRevenueReader,
} from "@/lib/grupo-mf-stripe-revenue"
import { prisma } from "@/lib/prisma"
import { getStripeClient } from "@/lib/stripe-server"

// Relatório agregado e somente leitura para o painel do Grupo MF.
// A autenticação é feita aqui (bearer em GRUPO_MF_REPORT_KEY); o proxy.ts não
// intercepta /api/grupo-mf, então não há sessão envolvida.
export const dynamic = "force-dynamic"
export const runtime = "nodejs"
// A leitura do Stripe pagina assinaturas e cobranças; folga para contas maiores.
export const maxDuration = 60

/**
 * Receita das assinaturas lida do Stripe (só leitura, só chave de produção).
 * Uma única leitura alimenta as três métricas; falha ou chave de teste
 * omite as três, sem derrubar o restante do relatório.
 */
function stripeRevenueLoader(monthStart: Date) {
  let pending: Promise<StripeRevenueMetrics> | null = null
  return (key: keyof StripeRevenueMetrics) => async () => {
    pending ??= (async () => {
      const stripe = getStripeClient()
      if (!stripe || !isLiveStripeKey(getStripeEnv().secretKey)) {
        throw new GrupoMfMetricUnavailable("Stripe sem chave de produção")
      }
      const reader: StripeRevenueReader = {
        subscriptions: () => stripe.subscriptions.list({ status: "all", limit: 100 }),
        charges: () => stripe.charges.list({ limit: 100 }),
      }
      try {
        return await computeStripeRevenue(reader, monthStart)
      } catch (error) {
        console.error("[grupo-mf][relatorio] receita do Stripe indisponível", {
          name: error instanceof Error ? error.name : typeof error,
        })
        throw new GrupoMfMetricUnavailable("Leitura do Stripe falhou")
      }
    })()
    return (await pending)[key]
  }
}

// Só contagens e somas; nenhuma consulta seleciona campos de pessoas.
function buildMetricSource(now: Date): GrupoMfMetricSource {
  const since30d = daysAgo(now, 30)
  const monthStart = startOfMonthSaoPaulo(now)
  const paidPackage = { status: "completed", amountCents: { gt: 0 } }
  const stripeRevenue = stripeRevenueLoader(monthStart)

  return {
    // Corretores cadastrados (no MVP a conta é o corretor individual).
    accounts: () => prisma.broker.count(),
    // Corretores com atividade registrada nos últimos 30 dias: acesso por
    // dispositivo confiável, uso do assistente de IA ou campanha no Studio.
    activeAccounts30d: () =>
      prisma.broker.count({
        where: {
          OR: [
            { aiLastInteractionAt: { gte: since30d } },
            { aiAssistantInteractions: { some: { createdAt: { gte: since30d } } } },
            { studioCampaigns: { some: { createdAt: { gte: since30d } } } },
            {
              user: {
                trustedDevices: {
                  some: {
                    revokedAt: null,
                    OR: [{ lastAccessAt: { gte: since30d } }, { trustedAt: { gte: since30d } }],
                  },
                },
              },
            },
          ],
        },
      }),
    newAccounts30d: () => prisma.broker.count({ where: { createdAt: { gte: since30d } } }),
    leads: () => prisma.lead.count(),
    leads30d: () => prisma.lead.count({ where: { createdAt: { gte: since30d } } }),
    leadsWon: () => prisma.lead.count({ where: { status: "WON" } }),
    properties: () => prisma.property.count(),
    publishedProperties: () => prisma.property.count({ where: { published: true } }),
    aiRuns: () => prisma.aiOperationTelemetry.count(),
    aiRuns30d: () => prisma.aiOperationTelemetry.count({ where: { createdAt: { gte: since30d } } }),
    // Espelho local do status da assinatura no Stripe (ACTIVE = ativa ou em trial no Stripe).
    activeSubscriptions: () => prisma.subscription.count({ where: { status: "ACTIVE" } }),
    // Receita das assinaturas e de tudo o que foi cobrado, lida do Stripe.
    mrrCents: stripeRevenue("mrrCents"),
    recognizedRevenueCents: stripeRevenue("recognizedRevenueCents"),
    recognizedRevenueMonthCents: stripeRevenue("recognizedRevenueMonthCents"),
    // Receita local dos pacotes extras pagos (créditos IA e expansão da carteira),
    // gravada pelo próprio EME; já está contida na receita reconhecida acima.
    extraPackagesRevenueCents: async () =>
      (await prisma.extraPackagePurchase.aggregate({ where: paidPackage, _sum: { amountCents: true } }))._sum.amountCents ?? 0,
    extraPackagesRevenueMonthCents: async () =>
      (
        await prisma.extraPackagePurchase.aggregate({
          where: { ...paidPackage, createdAt: { gte: monthStart } },
          _sum: { amountCents: true },
        })
      )._sum.amountCents ?? 0,
  }
}

export async function GET(request: Request) {
  const result = await handleGrupoMfReportRequest({
    method: request.method,
    authorization: request.headers.get("authorization"),
    configuredKey: process.env.GRUPO_MF_REPORT_KEY,
    loadSource: buildMetricSource,
  })
  return NextResponse.json(result.body, { status: result.status, headers: result.headers })
}

// HEAD cairia no GET por padrão; o contrato aceita apenas GET (o módulo devolve
// 503 com a rota fechada e 405 com ela aberta, sem consultar o banco).
export async function HEAD(request: Request) {
  const result = await handleGrupoMfReportRequest({
    method: request.method,
    authorization: request.headers.get("authorization"),
    configuredKey: process.env.GRUPO_MF_REPORT_KEY,
    loadSource: buildMetricSource,
  })
  return new NextResponse(null, { status: result.status, headers: result.headers })
}
