"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Clock3, Eye, MessageCircle, Sparkles, Trophy, UsersRound } from "lucide-react"

import { BrokerPageShell } from "@/components/broker-page-shell"
import type { LeadRecord } from "@/lib/lead-contract"
import { formatDateBR, formatPhone } from "@/lib/structured-fields"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

const leadStages = [
  {
    title: "Leads novos",
    description: "Interessados capturados pelo catálogo e anúncios.",
    icon: UsersRound,
  },
  {
    title: "Em atendimento",
    description: "Contatos que precisam de resposta ou acompanhamento.",
    icon: MessageCircle,
  },
  {
    title: "Convertidos",
    description: "Oportunidades que avançaram para visita, proposta ou venda.",
    icon: Trophy,
  },
  {
    title: "Perdidos",
    description: "Clientes sem aderência ou sem retorno após atendimento.",
    icon: Clock3,
  },
]

export function BrokerLeadsPage() {
  const [leads, setLeads] = useState<LeadRecord[]>([])
  const [feedback, setFeedback] = useState("")
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  useEffect(() => {
    let ignore = false

    fetch("/api/brokers/leads", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as { leads?: LeadRecord[]; error?: string } | null
        if (!response.ok) throw new Error(data?.error || "Não foi possível carregar seus leads.")
        if (!ignore) setLeads(data?.leads ?? [])
      })
      .catch((error) => {
        if (!ignore) setFeedback(error instanceof Error ? error.message : "Não foi possível carregar seus leads.")
      })

    return () => {
      ignore = true
    }
  }, [])

  const values = useMemo(
    () => [
      leads.filter((lead) => lead.status === "NEW").length,
      leads.filter((lead) => lead.status === "CONTACTED" || lead.status === "NEGOTIATING").length,
      leads.filter((lead) => lead.status === "WON").length,
      leads.filter((lead) => lead.status === "LOST").length,
    ],
    [leads],
  )

  async function updateLeadStatus(lead: LeadRecord, status: LeadRecord["status"]) {
    setIsUpdatingStatus(true)
    setFeedback("")

    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ status }),
      })
      const data = (await response.json().catch(() => null)) as { lead?: LeadRecord; error?: string } | null

      if (!response.ok || !data?.lead) {
        throw new Error(data?.error || "Não foi possível atualizar o status do lead.")
      }

      setLeads((current) => current.map((item) => (item.id === data.lead?.id ? data.lead : item)))
      setSelectedLead(data.lead)
    } catch (caughtError) {
      setFeedback(caughtError instanceof Error ? caughtError.message : "Não foi possível atualizar o status do lead.")
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  return (
    <BrokerPageShell title="Leads" primaryActionLabel="Novo imóvel" primaryActionHref="/corretor/novo-imovel">
      <div className="grid gap-6">
        <section className="rounded-[14px] border border-black/[0.06] bg-white p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#138a3e]/20 bg-[#138a3e]/10 px-3 py-1 text-[13px] font-medium text-[#138a3e]">
                <Sparkles className="size-3.5" />
                Pipeline inteligente
              </div>
              <h2 className="mt-5 text-3xl font-semibold tracking-tight text-[#17201b]">Leads organizados para vender melhor</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#636963]">
                Aqui ficam os contatos reais capturados pelo catálogo, imóveis e ações inteligentes do EME.
              </p>
            </div>
            <Button asChild className="h-10 rounded-xl bg-[#17201b] px-4 text-sm font-semibold text-[#f6f6f3] transition-all hover:bg-[#138a3e]">
              <Link href="/corretor/corretor-m">Analisar com Assessor EME</Link>
            </Button>
          </div>
        </section>

        <section className="grid min-w-0 grid-cols-2 gap-4 xl:grid-cols-4">
          {leadStages.map((stage, index) => (
            <Card key={stage.title} className="min-w-0 overflow-hidden rounded-[14px] border-black/[0.06] bg-white py-0">
              <CardHeader className="px-4 py-5 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex size-11 items-center justify-center rounded-[14px] border border-transparent bg-[#eef0ec] text-[#17201b]">
                    <stage.icon className="size-5" />
                  </div>
                  <p className="break-words text-2xl font-semibold text-[#17201b] sm:text-3xl">{values[index]}</p>
                </div>
                <CardTitle className="pt-3 text-lg text-[#17201b]">{stage.title}</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-5 pt-0 sm:px-5">
                <p className="text-sm leading-6 text-[#636963]">{stage.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-6">
          {feedback ? (
            <div className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {feedback}
            </div>
          ) : leads.length > 0 ? (
            <div className="grid gap-3">
              {leads.map((lead) => (
                <div key={lead.id} className="grid gap-4 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-[#17201b]">{lead.name || "Lead sem nome"}</p>
                      <span className="rounded-full border border-[#138a3e]/20 bg-[#138a3e]/10 px-2.5 py-1 text-[13px] text-[#138a3e]">
                        {lead.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#636963]">
                      {lead.propertyTitle || "Catálogo"}, {formatLeadSource(lead.source)}, {formatDateBR(lead.createdAt, "Data não disponível")}
                    </p>
                    {lead.message ? <p className="mt-2 line-clamp-2 text-sm text-[#636963]">{lead.message}</p> : null}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSelectedLead(lead)}
                    className="h-10 rounded-xl border border-black/[0.06] bg-white px-4 text-[#636963] hover:bg-white hover:text-[#17201b]"
                  >
                    <Eye className="size-4" />
                    Ver detalhes
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-[14px] border border-transparent bg-[#eef0ec] text-[#17201b]">
                <UsersRound className="size-6" />
              </div>
              <h3 className="text-xl font-semibold text-[#17201b]">Nenhum lead recebido ainda.</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#636963]">
                Compartilhe seu catálogo para começar.
              </p>
            </div>
          )}
        </section>
      </div>

      <Dialog open={!!selectedLead} onOpenChange={(open) => !open && setSelectedLead(null)}>
        <DialogContent className="max-h-[92vh] max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-[14px] border-black/[0.06] bg-white text-[#17201b] sm:max-w-2xl">
          {selectedLead ? (
            <div className="grid gap-5">
              <div>
                <DialogTitle className="text-2xl text-[#17201b]">{selectedLead.name || "Lead sem nome"}</DialogTitle>
                <DialogDescription className="mt-2 text-[#636963]">
                  Detalhes do lead capturado no catálogo.
                </DialogDescription>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <LeadInfo label="Telefone" value={formatPhone(selectedLead.phone) || "Não informado"} />
                <LeadInfo label="Imóvel de interesse" value={selectedLead.propertyTitle || "Catálogo"} />
                <LeadInfo label="Origem" value={formatLeadSource(selectedLead.source)} />
                <LeadInfo label="Data" value={formatDateBR(selectedLead.createdAt, "Data não disponível")} />
                <LeadInfo label="Busca" value={selectedLead.searchTerm || "Sem busca registrada"} />
                <LeadInfo label="Intenção" value={selectedLead.intent || "Sem intenção registrada"} />
              </div>

              <div className="rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
                <p className="text-sm text-[#636963]">Mensagem</p>
                <p className="mt-2 break-words text-sm leading-6 text-[#636963]">{selectedLead.message || "Sem mensagem registrada."}</p>
              </div>

              <label className="grid gap-2 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
                <span className="text-sm text-[#636963]">Status atual</span>
                <select
                  value={selectedLead.status === "NEGOTIATING" ? "CONTACTED" : selectedLead.status}
                  disabled={isUpdatingStatus}
                  onChange={(event) => updateLeadStatus(selectedLead, event.target.value as LeadRecord["status"])}
                  className="h-10 rounded-xl border border-black/[0.06] bg-white px-3 text-sm font-semibold text-[#17201b] outline-none focus:ring-2 focus:ring-[#138a3e]/35"
                >
                  <option value="NEW" className="bg-white">Novo</option>
                  <option value="CONTACTED" className="bg-white">Em atendimento</option>
                  <option value="WON" className="bg-white">Convertido</option>
                  <option value="LOST" className="bg-white">Perdido</option>
                </select>
              </label>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </BrokerPageShell>
  )
}

function formatLeadSource(source: string) {
  const normalized = source.toLowerCase()
  if (normalized.includes("catalog")) return "Catálogo"
  if (normalized.includes("assessor")) return "Assessor EME"
  if (normalized.includes("corretor_eme")) return "Corretor EME"
  if (normalized.includes("whatsapp")) return "WhatsApp"
  if (normalized.includes("manual")) return "Manual"
  if (normalized.includes("landing")) return "Landing page"
  return source || "Portal"
}

function LeadInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[14px] border border-black/[0.06] bg-[#fafaf8] p-4">
      <p className="text-sm text-[#636963]">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-[#17201b]">{value}</p>
    </div>
  )
}
