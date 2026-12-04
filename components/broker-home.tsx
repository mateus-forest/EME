"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Building2, CalendarDays, ChevronRight, FileSignature, MessageCircle, Plus, RefreshCw, Sparkles, UsersRound, WalletCards } from "lucide-react"
import { BrokerPageShell } from "@/components/broker-page-shell"
import { useBrokerProfile } from "@/components/use-broker-profile"
import styles from "./broker-home.module.css"

export type BrokerHomeSummary = {
  activePropertiesCount: number
  pending: { unattendedLeads: number; pendingAgenda: number; awaitingSignature: number; draftDocuments: number; overdueFinancialReceipts: number }
}

export function BrokerHome() {
  const { profile } = useBrokerProfile()
  const [summary, setSummary] = useState<BrokerHomeSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(false)
    fetch("/api/brokers/operation-health", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok || typeof data.activePropertiesCount !== "number" || !data.pending) throw new Error("Resumo indisponível")
        if (!controller.signal.aborted) setSummary(data)
      })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [attempt])

  return <BrokerPageShell title="Início" variant="home" contentClassName="!p-0">
    <BrokerHomeView name={profile.fullName} photoUrl={profile.photoUrl} summary={summary} loading={loading} error={error} onRetry={() => setAttempt((current) => current + 1)} />
  </BrokerPageShell>
}

type HomeViewProps = {
  name: string
  photoUrl?: string
  summary: BrokerHomeSummary | null
  loading?: boolean
  error?: boolean
  onRetry?: () => void
}

// A capa do Início muda com a hora do dia: sol na sala de manhã, piscina no fim da tarde, casa acesa à noite.
function homeMoment(now: Date) {
  const hour = now.getHours()
  if (hour >= 5 && hour < 12) return { greeting: "Bom dia", photo: "/landing-2026/premium/sala.webp", position: "50% 62%" }
  if (hour >= 12 && hour < 18) return { greeting: "Boa tarde", photo: "/landing-2026/premium/piscina.webp", position: "50% 58%" }
  return { greeting: "Boa noite", photo: "/landing-2026/premium/hero-a.webp", position: "50% 62%" }
}

export function BrokerHomeView({ name, photoUrl, summary, loading = false, error = false, onRetry }: HomeViewProps) {
  const firstName = name.trim().split(/\s+/)[0]
  const ready = !loading && !error && summary !== null
  const priorities = ready ? [
    { count: summary.pending.unattendedLeads, label: "Contatos sem atendimento", detail: "Quem demonstrou interesse e ainda espera resposta", href: "/corretor/clientes", icon: MessageCircle },
    { count: summary.pending.pendingAgenda, label: "Compromissos pendentes", detail: "Visitas e retornos de hoje, mais os atrasados", href: "/corretor/agenda", icon: CalendarDays },
    { count: summary.pending.awaitingSignature, label: "Contratos para assinatura", detail: "Propostas aceitas esperando assinatura", href: "/corretor/documentos/contratos", icon: FileSignature },
    { count: summary.pending.overdueFinancialReceipts, label: "Recebimentos atrasados", detail: "Valores vencidos que ainda não entraram", href: "/corretor/financeiro", icon: WalletCards },
    { count: summary.pending.draftDocuments, label: "Documentos em rascunho", detail: "Propostas e contratos que você começou", href: "/corretor/documentos", icon: FileSignature },
  ].filter((item) => item.count > 0) : []

  const todayLabel = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
  const today = todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)
  const moment = homeMoment(new Date())
  const totalPending = priorities.reduce((total, item) => total + item.count, 0)
  const shortcuts = [
    { title: "Meus imóveis", meta: ready ? `${summary.activePropertiesCount} ${summary.activePropertiesCount === 1 ? "ativo" : "ativos"}` : "", href: "/corretor/imoveis", icon: Building2 },
    { title: "Clientes", meta: "", href: "/corretor/clientes", icon: UsersRound },
    { title: "Agenda", meta: "", href: "/corretor/agenda", icon: CalendarDays },
    { title: "Negócios", meta: "", href: "/corretor/negocios", icon: FileSignature },
    { title: "Studio IA", meta: "", href: "/corretor/studio-ia", icon: Sparkles },
  ]

  return <div className={styles.home}>
    <section className={styles.intro} aria-label="Boas-vindas">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.introPhoto} src={moment.photo} alt="" style={{ objectPosition: moment.position }} />
      <div className={styles.introShade} aria-hidden="true" />
      <div className={styles.introBody}>
        <div className={styles.identity}>
          <div className={styles.portrait}>
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt={name || "Seu perfil"} />
            ) : <span aria-hidden="true">{firstName?.slice(0, 1) || "E"}</span>}
          </div>
          <div className={styles.greeting}>
            <h1>{moment.greeting}{firstName ? `, ${firstName}` : ""}.</h1>
            <p className={styles.who}>{today}. {ready ? (priorities.length > 0 ? `${totalPending} ${totalPending === 1 ? "item pede" : "itens pedem"} sua atenção.` : "Nada pendente por aqui.") : "Seu dia no EME."}</p>
          </div>
        </div>
        <Link href="/corretor/novo-imovel" className={styles.primary}><Plus size={17} aria-hidden="true" /> Adicionar imóvel</Link>
      </div>
    </section>

    <div className={styles.grid}>
      <section className={styles.today} aria-labelledby="home-priorities-title" aria-busy={loading}>
        <div className={styles.heading}><h2 id="home-priorities-title">Para hoje</h2></div>
        {loading ? <div className={styles.list} role="status" aria-label="Buscando suas pendências">{[0, 1, 2].map((index) => <div key={index} className={styles.skeleton} />)}</div>
          : error || !summary ? <div className={styles.status} role="status"><p>Não foi possível carregar suas pendências. Os atalhos ao lado continuam funcionando.</p><button onClick={onRetry} type="button"><RefreshCw size={15} aria-hidden="true" /> Tentar novamente</button></div>
          : priorities.length === 0 ? <div className={styles.empty}><h3>Nada pendente por aqui</h3><p>Atendimentos, agenda, assinaturas e recebimentos em dia</p></div>
          : <div className={styles.list}>{priorities.map((item) => <Link href={item.href} key={item.href} className={styles.row}><span className={styles.count}>{item.count}</span><div><h3>{item.label}</h3><p>{item.detail}</p></div><span className={styles.rowGo} aria-hidden="true"><ChevronRight size={18} /></span></Link>)}</div>}
      </section>

      <div className={styles.side}>
        <nav aria-labelledby="home-shortcuts-title">
          <div className={styles.heading}><h2 id="home-shortcuts-title">Atalhos</h2></div>
          <div className={styles.links}>{shortcuts.map((item) => <Link className={styles.link} href={item.href} key={item.href}><item.icon size={19} strokeWidth={1.6} aria-hidden="true" /><span>{item.title}</span>{item.meta ? <small>{item.meta}</small> : null}</Link>)}</div>
        </nav>
        <aside className={styles.assistant} aria-labelledby="home-assistant-title">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.dot} src="/dot/dot-eme.webp" alt="" width={96} height={96} />
          <h2 id="home-assistant-title">Pergunte ao Dot</h2>
          <p>O Dot lê sua agenda, seus clientes e seu financeiro e responde em poucas linhas.</p>
          <Link href="/corretor/cos" className={styles.assistantAction}><MessageCircle size={16} aria-hidden="true" /> Abrir o Dot</Link>
          <Link href="/corretor/suporte" className={styles.support}>Falar com o suporte</Link>
        </aside>
      </div>
    </div>

    <section className={styles.catalog} aria-labelledby="home-catalog-title">
      <div className={styles.catalogCopy}><h2 id="home-catalog-title">Seu catálogo público</h2><p>Os imóveis publicados aparecem com seu nome e seu CRECI. É o endereço que você manda para os clientes.</p><Link href="/corretor/catalogo" className={styles.catalogAction}>Editar catálogo</Link></div>
      <div className={styles.catalogPhoto} style={{ backgroundImage: "url(/landing-2026/assets/casa.webp)" }} role="img" aria-label="Fachada de uma casa com jardim" />
    </section>
  </div>
}
