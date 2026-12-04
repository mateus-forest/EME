"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Clapperboard, ImagePlus, LayoutGrid, type LucideIcon } from "lucide-react"

import { BrokerPageShell } from "@/components/broker-page-shell"
import { BrokerPageIntro } from "@/components/broker-portal-ui"
import { studioCampaignsClient, type StudioCampaignRecord } from "@/lib/studio-campaigns-client"
import {
  formatStudioCampaignDate,
  formatStudioCampaignKind,
  resolveStudioLibraryThumbnail,
} from "@/lib/studio-campaigns-ui"

type StudioAction = {
  title: string
  description: string
  icon: LucideIcon
  href: string
}

// O Studio fica com o que o corretor usa no dia a dia: imagem, vídeo e post editável.
// As outras rotas do Studio continuam existindo, só saem da entrada.
const studioActions: StudioAction[] = [
  {
    title: "Criar imagem",
    description: "Mobilie um ambiente, acerte a luz ou limpe a foto de um imóvel da sua carteira.",
    icon: ImagePlus,
    href: "/corretor/studio-ia/preparar-imovel",
  },
  {
    title: "Criar vídeo",
    description: "Um vídeo curto do imóvel montado a partir das melhores fotos.",
    icon: Clapperboard,
    href: "/corretor/studio-ia/criar-video-do-imovel",
  },
  {
    title: "Post para feed e reels",
    description: "Texto e imagens no formato do Instagram, prontos para você editar e publicar.",
    icon: LayoutGrid,
    href: "/corretor/studio-ia/criar-campanha-instagram",
  },
]

export function BrokerStudioIaHomePage() {
  const [campaigns, setCampaigns] = useState<StudioCampaignRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    studioCampaignsClient
      .list({ page: 1, limit: 6 })
      .then((result) => {
        if (active) setCampaigns(Array.isArray(result?.campaigns) ? result.campaigns : [])
      })
      .catch((caughtError: unknown) => {
        if (active) setError(caughtError instanceof Error ? caughtError.message : "Não foi possível carregar os itens recentes")
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const recentCampaigns = useMemo(
    () => [...campaigns]
      .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
      .slice(0, 6),
    [campaigns],
  )

  return (
    <BrokerPageShell title="Studio IA">
      <div className="grid min-w-0 gap-8">
        <BrokerPageIntro
          eyebrow="Studio IA"
          title="O que você quer criar"
          description="Imagens, vídeos e posts feitos a partir dos imóveis da sua carteira."
          actions={
            <Link
              href="/corretor/studio-ia/biblioteca"
              className="inline-flex h-11 w-fit shrink-0 items-center gap-2 rounded-full border border-[#c9cdc7] bg-white px-5 text-[14px] font-medium text-[#17201b] transition-colors hover:border-[#17201b]"
            >
              Abrir a biblioteca
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />

        <section
          data-testid="studio-actions"
          aria-label="Criar no Studio"
          className="grid min-w-0 gap-px overflow-hidden rounded-[var(--broker-radius-lg)] border border-[var(--broker-border)] bg-[var(--broker-border)] md:grid-cols-3"
        >
          {studioActions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.title}
                href={action.href}
                className="group flex min-h-[12rem] min-w-0 flex-col bg-white p-6 transition-colors hover:bg-[#fafaf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#138a3e]"
              >
                <Icon className="size-5 text-[#636963] transition-colors group-hover:text-[#138a3e]" strokeWidth={1.5} aria-hidden="true" />
                <h2 className="mt-6 text-[20px] font-medium leading-tight tracking-[-0.01em] text-[#17201b]">{action.title}</h2>
                <p className="mt-2 text-[15px] leading-6 text-[#636963]">{action.description}</p>
                <span className="mt-auto pt-6 text-[14px] font-medium text-[#17201b] underline decoration-[#c9cdc7] underline-offset-4 group-hover:decoration-[#17201b]">
                  Começar
                </span>
              </Link>
            )
          })}
        </section>

        <section aria-labelledby="studio-recent-title" className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="studio-recent-title" className="text-[17px] font-medium text-[#17201b]">Recentes</h2>
            <Link
              href="/corretor/studio-ia/biblioteca"
              className="inline-flex min-h-11 items-center text-[14px] font-medium text-[#17201b] underline underline-offset-4 hover:text-[#138a3e]"
            >
              Ver todos
            </Link>
          </div>
          <div className="overflow-hidden rounded-[var(--broker-radius-lg)] border border-[var(--broker-border)] bg-white">
            {isLoading ? (
              <div className="grid gap-px bg-[#e8ebe6] sm:grid-cols-2 lg:grid-cols-3" aria-label="Carregando itens recentes">
                {Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-[76px] bg-white" />)}
              </div>
            ) : error ? (
              <p className="px-5 py-6 text-[15px] text-[#636963]">Não foi possível carregar os itens recentes</p>
            ) : recentCampaigns.length ? (
              <div className="grid gap-px bg-[#e8ebe6] sm:grid-cols-2 lg:grid-cols-3">
                {recentCampaigns.map((campaign) => <RecentStudioItem key={campaign.id} campaign={campaign} />)}
              </div>
            ) : (
              <p className="px-5 py-6 text-[15px] leading-6 text-[#636963]">
                Nada criado ainda. O que você criar aparece aqui e fica guardado na biblioteca.
              </p>
            )}
          </div>
        </section>
      </div>
    </BrokerPageShell>
  )
}

function RecentStudioItem({ campaign }: { campaign: StudioCampaignRecord }) {
  const thumbnail = useMemo(() => resolveStudioLibraryThumbnail(campaign), [campaign])
  const initialCandidates = useMemo(
    () => [thumbnail.src, ...thumbnail.fallbacks].filter((candidate) => !candidate.startsWith("data:image/svg+xml")),
    [thumbnail],
  )
  const [candidates, setCandidates] = useState(initialCandidates)

  useEffect(() => setCandidates(initialCandidates), [initialCandidates])

  return (
    <Link href={`/corretor/studio-ia/biblioteca/${campaign.id}`} className="group flex min-w-0 items-center gap-3 bg-white p-3 transition-colors hover:bg-[#fafaf8]">
      <div className="h-[52px] w-16 shrink-0 overflow-hidden rounded-[8px] bg-[#eef0ec]">
        {candidates[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={candidates[0]} alt="" className="h-full w-full object-cover" onError={() => setCandidates((current) => current.slice(1))} />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[#636963]"><ImagePlus className="size-4" aria-hidden="true" /></span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-[#17201b] group-hover:text-[#138a3e]">{campaign.title}</p>
        <p className="mt-0.5 truncate text-[13px] text-[#636963]">{formatStudioCampaignKind(campaign.kind)}, {formatStudioCampaignDate(campaign.createdAt)}</p>
      </div>
    </Link>
  )
}
