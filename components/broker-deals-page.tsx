"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"

import { BrokerPageShell } from "@/components/broker-page-shell"
import ui from "@/components/portal-premium/portal-premium.module.css"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatDateBR } from "@/lib/structured-fields"

// Negócios: as propostas do corretor em quadro, por status.
// Lê e altera somente o status, pelo mesmo endpoint da tela de Documentos.
type Proposal = {
  id: string
  title: string
  status: string
  leadName: string
  propertyTitle: string
  createdAt: string
}

type StageId = "draft" | "generated" | "signed" | "archived"

const STAGES: Array<{ id: StageId; title: string; empty: string }> = [
  { id: "draft", title: "Rascunho", empty: "Nenhuma proposta em preparo." },
  { id: "generated", title: "Gerada", empty: "Nenhuma proposta gerada aguardando assinatura." },
  { id: "signed", title: "Assinada", empty: "Quando uma proposta for assinada, ela aparece aqui." },
  { id: "archived", title: "Arquivada", empty: "Nenhuma proposta arquivada." },
]

function stageOf(status: string): StageId {
  return STAGES.some((stage) => stage.id === status) ? (status as StageId) : "draft"
}

export function BrokerDealsPage() {
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [search, setSearch] = useState("")
  const [movingId, setMovingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError("")
    try {
      const response = await fetch("/api/brokers/documents?status=all&type=proposal", { credentials: "include", cache: "no-store" })
      const data = (await response.json().catch(() => null)) as { documents?: Proposal[]; error?: string } | null
      if (!response.ok) throw new Error(data?.error || "Não foi possível carregar as propostas.")
      setProposals(Array.isArray(data?.documents) ? data.documents : [])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar as propostas.")
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function move(proposal: Proposal, status: StageId) {
    setMovingId(proposal.id)
    setNotice("")
    try {
      const response = await fetch("/api/brokers/documents", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: proposal.id, status }),
      })
      const data = (await response.json().catch(() => null)) as { document?: Proposal; error?: string } | null
      if (!response.ok || !data?.document) throw new Error(data?.error || "Não foi possível mover a proposta.")
      setProposals((current) => current.map((item) => (item.id === proposal.id ? { ...item, status: data.document!.status } : item)))
      setNotice(`${proposal.title} movida para ${STAGES.find((stage) => stage.id === status)?.title}.`)
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Não foi possível mover a proposta.")
    } finally {
      setMovingId(null)
    }
  }

  const term = search.trim().toLowerCase()
  const visible = useMemo(
    () =>
      term
        ? proposals.filter((proposal) => [proposal.title, proposal.leadName, proposal.propertyTitle].some((field) => field.toLowerCase().includes(term)))
        : proposals,
    [proposals, term],
  )

  return (
    <BrokerPageShell title="Negócios" primaryActionLabel="Criar proposta" primaryActionHref="/corretor/documentos">
      <div className={ui.scope}>
        <div className={ui.toolbar}>
          <label className={ui.search}>
            <Search aria-hidden="true" className={ui.searchIcon} />
            <span className={ui.searchLabel}>Buscar</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="cliente, imóvel ou proposta"
              aria-label="Buscar proposta"
              autoComplete="off"
            />
          </label>
        </div>

        <p role="status" aria-live="polite" className={notice ? "text-sm text-[#17201b]" : "sr-only"}>
          {notice}
        </p>
        {error ? (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error}{" "}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => void load()}>
              Tentar de novo
            </button>
          </p>
        ) : null}

        <div className={ui.board} aria-busy={!loaded}>
          {STAGES.map((stage) => {
            const items = visible.filter((proposal) => stageOf(proposal.status) === stage.id)
            return (
              <section key={stage.id} className={ui.column} aria-labelledby={`etapa-${stage.id}`}>
                <h2 id={`etapa-${stage.id}`} className={ui.columnTitle}>
                  {stage.title} <span>{loaded ? items.length : ""}</span>
                </h2>
                {!loaded ? (
                  <div className={ui.skeleton} style={{ borderRadius: 10 }} />
                ) : items.length === 0 ? (
                  <p className={ui.columnEmpty}>{term ? "Nenhuma proposta com essa busca." : stage.empty}</p>
                ) : (
                  items.map((proposal) => (
                    <article key={proposal.id} className={ui.card}>
                      <h3 className={ui.cardTitle}>
                        <Link href="/corretor/documentos">{proposal.title}</Link>
                      </h3>
                      <p className={ui.cardWho}>{proposal.leadName || "Cliente não vinculado"}</p>
                      <p className={ui.cardMeta}>{proposal.propertyTitle || "Imóvel não vinculado"}</p>
                      <div className={ui.cardFoot}>
                        <span>Criada em {formatDateBR(proposal.createdAt, "—")}</span>
                        <span style={{ position: "relative", zIndex: 2 }}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" className={ui.pageButton} disabled={movingId === proposal.id}>
                                {movingId === proposal.id ? "Movendo" : "Mover para…"}
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-52 rounded-xl border-black/[0.07] bg-white p-1.5 text-[#17201b]">
                              {STAGES.filter((target) => target.id !== stage.id).map((target) => (
                                <DropdownMenuItem key={target.id} className="min-h-11 rounded-lg" onSelect={() => void move(proposal, target.id)}>
                                  {target.title}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </span>
                      </div>
                    </article>
                  ))
                )}
                <Link href="/corretor/documentos" className={ui.pageButton} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", borderStyle: "dashed", textDecoration: "none" }}>
                  Criar proposta
                </Link>
              </section>
            )
          })}
        </div>
      </div>
    </BrokerPageShell>
  )
}
