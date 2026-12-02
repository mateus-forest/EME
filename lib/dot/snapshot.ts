import "server-only"
import { routeCosLaunchFinancialQuery } from "@/lib/cos-launch/finance"
import { listClientCards, listDocumentCards, listPropertyCards, routeGuidedCosLaunchQuery } from "@/lib/cos-launch/queries"
import { prisma } from "@/lib/prisma"
import type { CosLaunchCard, CosLaunchResponse } from "@/lib/cos-launch/types"

// Retrato curto e real da conta do corretor, para o Dot conversar com dados e não com manual.
// Reaproveita as mesmas consultas que já montam os cartões do Dot.

function cardLine(card: CosLaunchCard) {
  const meta = card.meta.filter((item) => item.value).map((item) => `${item.label}: ${item.value}`).join("; ")
  return [card.title, card.subtitle, card.status ? `status: ${card.status}` : "", meta].filter(Boolean).join(" | ")
}

function section<T>(result: PromiseSettledResult<T>, fallback: T): T {
  return result.status === "fulfilled" ? result.value : fallback
}

export function describeResponse(response: CosLaunchResponse | null | undefined) {
  if (!response) return ""
  return [response.message, ...(response.cards ?? []).map(cardLine)].filter(Boolean).join("\n")
}

export async function buildDotSnapshot(brokerId: string) {
  const today = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })
  const results = await Promise.allSettled([
    routeGuidedCosLaunchQuery("query:agenda:period:next-7", brokerId),
    listClientCards(brokerId, {}, 10),
    prisma.lead.count({ where: { brokerId } }),
    listPropertyCards(brokerId, {}, 8),
    prisma.property.count({ where: { brokerId } }),
    listDocumentCards(brokerId, undefined, {}, 6),
    routeCosLaunchFinancialQuery("query:finance", brokerId),
    routeCosLaunchFinancialQuery("query:finance:upcoming", brokerId),
  ])
  const agenda = section(results[0], null) as CosLaunchResponse | null
  const clients = section(results[1], []) as CosLaunchCard[]
  const clientTotal = section(results[2], 0) as number
  const properties = section(results[3], []) as CosLaunchCard[]
  const propertyTotal = section(results[4], 0) as number
  const documents = section(results[5], []) as CosLaunchCard[]
  const finance = section(results[6], null) as CosLaunchResponse | null
  const upcoming = section(results[7], null) as CosLaunchResponse | null

  return [
    `Hoje é ${today}.`,
    `Agenda dos próximos 7 dias:\n${describeResponse(agenda) || "sem compromissos"}`,
    `Clientes: ${clientTotal} no total. Os mais recentes:\n${clients.map(cardLine).join("\n") || "nenhum"}`,
    `Imóveis: ${propertyTotal} na carteira. Os mais recentes:\n${properties.map(cardLine).join("\n") || "nenhum"}`,
    `Propostas e contratos recentes:\n${documents.map(cardLine).join("\n") || "nenhum"}`,
    `Financeiro:\n${finance?.message ?? "sem dados"}`,
    `Próximos recebimentos:\n${upcoming?.message ?? "sem dados"}`,
  ].join("\n\n").slice(0, 9000)
}
