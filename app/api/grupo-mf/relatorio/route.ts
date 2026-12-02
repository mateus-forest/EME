import { NextResponse } from "next/server"

import {
  daysAgo,
  handleGrupoMfReportRequest,
  startOfMonthSaoPaulo,
  type GrupoMfMetricSource,
} from "@/lib/grupo-mf-report"
import { prisma } from "@/lib/prisma"

// Relatório agregado e somente leitura para o painel do Grupo MF.
// A autenticação é feita aqui (bearer em GRUPO_MF_REPORT_KEY); o proxy.ts não
// intercepta /api/grupo-mf, então não há sessão envolvida.
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

// Só contagens e somas; nenhuma consulta seleciona campos de pessoas.
function buildMetricSource(now: Date): GrupoMfMetricSource {
  const since30d = daysAgo(now, 30)
  const monthStart = startOfMonthSaoPaulo(now)
  const paidPackage = { status: "completed", amountCents: { gt: 0 } }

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
    // Receita local só existe para pacotes extras pagos (créditos IA e expansão
    // da carteira). Mensalidades ficam só no Stripe e não entram aqui.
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
