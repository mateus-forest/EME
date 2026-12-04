"use client"

import { useState } from "react"
import {
  Copy,
  ExternalLink,
  Mail,
  MessageCircleMore,
  PencilLine,
  RefreshCw,
  Trash2,
  UserCheck,
} from "lucide-react"

import type { AgencyBroker } from "@/components/agency-brokers-data"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

type AgencyBrokerManagementModalProps = {
  broker: AgencyBroker | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: (broker: AgencyBroker) => void
  onToggleStatus?: (broker: AgencyBroker) => void
  onSecondaryAction?: (broker: AgencyBroker) => void
  onDelete?: (broker: AgencyBroker) => void
}

export function AgencyBrokerManagementModal({
  broker,
  open,
  onOpenChange,
  onEdit,
  onToggleStatus,
  onSecondaryAction,
  onDelete,
}: AgencyBrokerManagementModalProps) {
  const [copyFeedback, setCopyFeedback] = useState(false)

  async function copyCatalogLink(link: string) {
    try {
      await navigator.clipboard.writeText(link)
      setCopyFeedback(true)
      window.setTimeout(() => setCopyFeedback(false), 1800)
    } catch {
      setCopyFeedback(false)
    }
  }

  function openCatalogLink(link: string) {
    const slug = link.split("/").pop() || "marina-costa"
    window.open(`/catalogo/${slug}`, "_blank", "noopener,noreferrer")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton className="max-h-[92vh] max-w-[calc(100%-1.5rem)] overflow-hidden rounded-[1.75rem] border-[#dfe2dc] bg-white p-0 text-[#17201b] shadow-none sm:max-w-6xl">
        {broker && (
          <div className="max-h-[92vh] overflow-y-auto p-5 sm:p-6">
            <DialogTitle className="sr-only">{broker.name}</DialogTitle>
            <DialogDescription className="sr-only">Gestão interna do corretor com desempenho, catálogo, imóveis e ações administrativas.</DialogDescription>

            <div className="grid gap-6">
              <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
                <div className="rounded-[1.5rem] border border-[#dfe2dc] bg-[#fafaf8] p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full bg-[#138a3e]/15 text-lg font-semibold text-[#0f6e31]">{broker.initials}</div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-2xl font-semibold text-[#17201b]">{broker.name}</h3>
                          <span className={`rounded-full border px-3 py-1 text-xs ${broker.status === "Ativo" ? "border-[#138a3e]/20 bg-[#138a3e]/10 text-[#0f6e31]" : "border-[#dfe2dc] bg-[#fafaf8] text-[#636963]"}`}>{broker.status}</span>
                        </div>
                        <div className="mt-3 grid gap-2 text-sm text-[#636963]">
                          <div className="flex items-center gap-2"><UserCheck className="size-4 text-[#0f6e31]" /><span>CRECI {broker.creci}</span></div>
                          <div className="flex items-center gap-2"><Mail className="size-4 text-[#0f6e31]" /><span>{broker.email}</span></div>
                          <div className="flex items-center gap-2"><MessageCircleMore className="size-4 text-[#0f6e31]" /><span>{broker.whatsApp}</span></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
                  <MetricCard title="Imóveis ativos" value={String(broker.properties)} />
                  <MetricCard title="Visualizações" value={broker.views} />
                  <MetricCard title="Cliques no WhatsApp" value={broker.clicks} />
                  <MetricCard title="Leads gerados" value={String(broker.leads)} />
                </div>
              </section>

              <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="grid gap-6">
                  <div className="rounded-[1.5rem] border border-[#dfe2dc] bg-[#fafaf8] p-5">
                    <div className="min-w-0">
                      <p className="text-xs text-[#636963]">Catálogo</p>
                      <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl border border-[#dfe2dc] bg-[#17201b]/5 px-3 py-2.5">
                        <ExternalLink className="size-4 shrink-0 text-[#636963]" />
                        <p className="min-w-0 truncate text-base font-medium text-[#17201b]">{broker.catalogLink}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" variant="ghost" onClick={() => copyCatalogLink(broker.catalogLink)} className="h-9 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-4 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]">
                        <Copy className="size-4" />
                        {copyFeedback ? "Link copiado" : "Copiar link"}
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => openCatalogLink(broker.catalogLink)} className="h-9 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-4 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]">
                        <ExternalLink className="size-4" />
                        Abrir catálogo
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-[#dfe2dc] bg-[#fafaf8] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xl font-semibold text-[#17201b]">Imóveis do corretor</p>
                        <p className="mt-1 text-sm text-[#636963]">Últimos imóveis publicados por {broker.name.split(" ")[0]}.</p>
                      </div>
                      <Button variant="ghost" onClick={() => openCatalogLink(broker.catalogLink)} className="h-9 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-4 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]">
                        Ver todos os imóveis
                      </Button>
                    </div>

                    <div className="mt-4 grid gap-3">
                      {broker.recentProperties.map((property) => (
                        <div key={property.title} className="grid gap-4 rounded-[1.25rem] border border-[#dfe2dc] bg-[#17201b]/5 p-4 md:grid-cols-[110px_minmax(0,1fr)_90px]">
                          <div className="overflow-hidden rounded-[1rem] border border-[#dfe2dc]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={property.image} alt={property.title} className="h-full w-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-base font-medium text-[#17201b]">{property.title}</p>
                            <p className="mt-1 text-sm text-[#636963]">{property.location}</p>
                            <p className="mt-3 text-lg font-semibold text-[#17201b]">{property.price}</p>
                          </div>
                          <div className="flex items-start md:justify-end">
                            <span className={`rounded-full border px-3 py-1.5 text-xs ${property.status === "Publicado" ? "border-[#138a3e]/20 bg-[#138a3e]/10 text-[#0f6e31]" : "border-[#dfe2dc] bg-[#fafaf8] text-[#636963]"}`}>{property.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid gap-6">
                  <div className="rounded-[1.5rem] border border-[#dfe2dc] bg-[#fafaf8] p-5">
                    <p className="text-xl font-semibold text-[#17201b]">Ações de gestão</p>
                    <div className="mt-4 grid gap-2.5">
                      <Button onClick={() => onEdit?.(broker)} className="h-10 rounded-xl bg-[#17201b] text-sm font-semibold text-white transition-all hover:bg-[#138a3e] hover:shadow-[#138a3e]/30">
                        <PencilLine className="size-4" />
                        Editar corretor
                      </Button>
                      <Button variant="ghost" onClick={() => onToggleStatus?.(broker)} className="h-10 rounded-xl border border-[#dfe2dc] bg-[#fafaf8] text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]">
                        <UserCheck className="size-4" />
                        {broker.actionLabel}
                      </Button>
                      <Button variant="ghost" onClick={() => onSecondaryAction?.(broker)} className="h-10 rounded-xl border border-[#dfe2dc] bg-[#fafaf8] text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]">
                        <RefreshCw className="size-4" />
                        {broker.secondaryAction}
                      </Button>
                      <Button variant="ghost" onClick={() => onDelete?.(broker)} className="h-10 rounded-xl border border-[#ff6b6b]/15 bg-[#ff6b6b]/8 text-[#ff9b9b] hover:bg-[#ff6b6b]/12 hover:text-[#ffc1c1]">
                        <Trash2 className="size-4" />
                        Excluir corretor
                      </Button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1.25rem] border border-[#dfe2dc] bg-[#fafaf8] p-4">
      <p className="text-sm text-[#636963]">{title}</p>
      <p className="mt-2 text-2xl font-semibold text-[#17201b]">{value}</p>
    </div>
  )
}
