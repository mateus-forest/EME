"use client"

import Image from "next/image"
import Link from "next/link"
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Mail,
  Map,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  Share2,
  Sparkles,
  Star,
  Sun,
  TrendingUp,
} from "lucide-react"

import { AssistantLauncher } from "@/components/marketplace/assistant/assistant-launcher"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import type { PublicBrokerCatalogData } from "@/lib/public-catalog"
import { formatPhone } from "@/lib/structured-fields"
import {
  buildBrokerCatalogPath,
  buildBrokerCatalogUrl,
} from "@/lib/public-catalog-url"
import { createWhatsAppUrl } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"
import {
  CATALOG_DIALOG_SURFACE_CLASS,
  CATALOG_GLASS_SURFACE_CLASS,
  CATALOG_ICON_SURFACE_CLASS,
  CATALOG_PRIMARY_CTA_CLASS,
  CATALOG_SECONDARY_CTA_CLASS,
} from "@/lib/catalog-visual-system"
import { BrokerSpecialtyChips } from "@/components/broker-specialty-chips"
import { useCatalogTheme } from "@/components/catalog-theme-provider"
import { WhatsappGlyph } from "@/components/marketplace/property/whatsapp-glyph"

const PREMIUM_BANNER_FALLBACK = "/marketplace/images/hero-residence.png"

type CatalogView = "properties" | "listing" | "about"

function creciLabel(catalog: PublicBrokerCatalogData) {
  if (!catalog.creci) return ""
  const creci = catalog.creci.toLocaleUpperCase("pt-BR").startsWith("CRECI")
    ? catalog.creci
    : `CRECI ${catalog.creci}`
  return catalog.creciUf && !creci.toLocaleUpperCase("pt-BR").includes(catalog.creciUf.toLocaleUpperCase("pt-BR"))
    ? `${creci}, ${catalog.creciUf}`
    : creci
}

export function BrokerCatalogHeader({
  catalog,
  view,
  onContact,
  onShare,
}: {
  catalog: PublicBrokerCatalogData
  view: CatalogView
  onContact: () => void
  onShare: () => void
}) {
  const catalogPath = buildBrokerCatalogPath(catalog.slug)
  const { theme, toggleTheme } = useCatalogTheme()
  const isDark = theme === "dark"
  const themeLabel = isDark ? "Ativar tema claro" : "Ativar tema escuro"

  return (
    <header className="catalog-header">
      <div className="catalog-header-inner">
        <Link href={catalogPath} aria-label="EME — início do catálogo" className="catalog-logo">
          <Image src="/marketplace/eme-logo-raw.svg" alt="EME" width={56} height={36} priority />
        </Link>
        <nav aria-label="Navegação do catálogo" className="catalog-nav">
          <CatalogNavLink href={catalogPath} active={view !== "about"}>Imóveis</CatalogNavLink>
          <CatalogNavLink href={catalogPath + "/sobre"} active={view === "about"}>Sobre</CatalogNavLink>
        </nav>
        <div className="catalog-header-actions">
          <div className="hidden md:block"><AssistantLauncher className="!size-11 !p-0" labelClassName="sr-only" /></div>
          <button type="button" onClick={toggleTheme} className="catalog-icon" aria-label={themeLabel} aria-pressed={isDark}>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button type="button" onClick={onShare} className="catalog-icon catalog-share" aria-label="Compartilhar catálogo"><Share2 size={18} /></button>
          <button type="button" onClick={onContact} className="catalog-contact" aria-label="Falar com o corretor"><WhatsappGlyph className="size-[18px]" /><span>Contato</span></button>
        </div>
      </div>
    </header>
  )
}

function CatalogNavLink({ href, active, children }: { href: string; active: boolean; children: string }) {
  return <Link href={href} aria-current={active ? "page" : undefined}>{children}</Link>
}

export function BrokerProfileHero({
  catalog,
  priceRange,
  compact = false,
}: {
  catalog: PublicBrokerCatalogData
  priceRange: string
  compact?: boolean
  onShare: () => void
  onWhatsApp: () => void
}) {
  const metrics = [
    catalog.experienceYears && catalog.experienceYears > 0
      ? { icon: CalendarDays, value: `${catalog.experienceYears} ${catalog.experienceYears === 1 ? "ano" : "anos"}`, label: "Tempo de atuação" }
      : null,
    catalog.soldProperties && catalog.soldProperties > 0
      ? { icon: TrendingUp, value: catalog.soldProperties.toLocaleString("pt-BR"), label: "Imóveis vendidos" }
      : null,
    catalog.cities.length
      ? { icon: MapPin, value: `${catalog.cities.length} ${catalog.cities.length === 1 ? "cidade" : "cidades"}`, label: "Cidades atendidas" }
      : null,
    catalog.serviceArea
      ? { icon: Map, value: catalog.serviceArea, label: "Área de atuação" }
      : null,
    priceRange && priceRange !== "Consulte"
      ? { icon: CircleDollarSign, value: priceRange, label: "Faixa de preço", wideMobile: true }
      : null,
  ].filter((metric): metric is NonNullable<typeof metric> => Boolean(metric))

  // Topo do catálogo: a foto do topo que o corretor escolhe no portal, de ponta a ponta,
  // com o corretor apresentado sobre a parte escura da imagem. Igual em Imóveis e em Sobre.
  const catalogPath = buildBrokerCatalogPath(catalog.slug)
  const firstName = catalog.displayName.split(" ")[0] || "o corretor"
  const scene = (
    <section className="catalog-hero" aria-label="Seu corretor">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="catalog-hero-photo" src={catalog.bannerUrl || PREMIUM_BANNER_FALLBACK} alt="" fetchPriority="high" decoding="async" />
      <div className="catalog-hero-shade" aria-hidden="true" />
      <div className="catalog-hero-body">
        <div className="catalog-profile-main">
          <div className="catalog-portrait">
            {catalog.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={catalog.photoUrl} alt={catalog.displayName} />
            ) : <span>{getInitials(catalog.displayName)}</span>}
          </div>
          <div className="catalog-profile-copy">
            <h1>{catalog.displayName}</h1>
            <p className="catalog-profile-meta">
              {creciLabel(catalog) ? (
                <span className={catalog.creciVerified ? "catalog-creci is-verified" : "catalog-creci"}>
                  {creciLabel(catalog)}{catalog.creciVerified ? ", verificado" : ""}
                </span>
              ) : null}
              {catalog.serviceArea ? <span>{catalog.serviceArea}</span> : null}
            </p>
            {catalog.specialties.length ? <p className="catalog-specialty">{catalog.specialties.slice(0, 3).join(", ")}</p> : null}
          </div>
        </div>
        {compact ? (
          <Link className="catalog-profile-link" href={catalogPath + "/sobre"}>Conheça {firstName} <ChevronRight size={16} aria-hidden="true" /></Link>
        ) : (
          <Link className="catalog-profile-link" href={catalogPath}>Ver os imóveis <ChevronRight size={16} aria-hidden="true" /></Link>
        )}
      </div>
    </section>
  )

  if (compact) return scene

  return (
    <>
      {scene}
      {metrics.length ? (
        <dl className="catalog-facts">
          {metrics.map(({ value, label }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  )
}

export function BrokerAboutContent({ catalog, onContact }: { catalog: PublicBrokerCatalogData; onContact: () => void }) {
  const hasBiography = Boolean(catalog.bio)
  const hasArea = Boolean(catalog.serviceArea || catalog.cities.length)
  const hasSpecialties = catalog.specialties.length > 0
  const hasDifferentials = catalog.differentials.length > 0

  return (
    <section className="mx-auto grid max-w-[1240px] gap-5 px-3 pb-14 pt-8 sm:px-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,.85fr)] xl:px-0">
      <div className="grid content-start gap-5">
        {hasBiography ? (
          <article className={cn(CATALOG_GLASS_SURFACE_CLASS, "rounded-[14px] p-6 sm:p-8")}>
            <SectionTitle icon={Sparkles}>Sobre o corretor</SectionTitle>
            <div className="mt-4 max-w-[62ch] whitespace-pre-line text-[17px] leading-8 text-[#17201b]">{catalog.bio}</div>
          </article>
        ) : null}

        {catalog.videoUrl ? (
          <article className={cn(CATALOG_GLASS_SURFACE_CLASS, "rounded-[14px] p-4 sm:p-6")}>
            <h2 className="px-1 text-[20px] font-medium text-[#17201b]">Vídeo de apresentação</h2>
            <div className="mt-4 flex min-h-48 items-center justify-center overflow-hidden rounded-[12px] bg-[#101411]">
              <video src={catalog.videoUrl} controls preload="metadata" playsInline className="h-auto max-h-[680px] w-auto max-w-full object-contain" aria-label={`Vídeo de apresentação de ${catalog.displayName}`} />
            </div>
          </article>
        ) : null}

        {hasSpecialties ? (
          <article className={cn(CATALOG_GLASS_SURFACE_CLASS, "rounded-[14px] p-6")}>
            <SectionTitle icon={Star}>Especialidades</SectionTitle>
            <p className="mt-3 text-[16px] leading-7 text-[#17201b]">{catalog.specialties.join(", ")}</p>
          </article>
        ) : null}
      </div>

      <aside className="grid content-start gap-5">
        {hasArea ? (
          <article className={cn(CATALOG_GLASS_SURFACE_CLASS, "rounded-[14px] p-6")}>
            <SectionTitle icon={MapPin}>Atuação</SectionTitle>
            {catalog.serviceArea ? <p className="mt-3 text-[15px] leading-6 text-[#636963]">{catalog.serviceArea}</p> : null}
            {catalog.cities.length ? (
              <ul className="mt-3 grid">
                {catalog.cities.map((city) => <li key={city} className="border-b border-[#e8ebe6] py-2 text-[15px] text-[#17201b] last:border-b-0">{city}</li>)}
              </ul>
            ) : null}
          </article>
        ) : null}

        {hasDifferentials ? (
          <article className={cn(CATALOG_GLASS_SURFACE_CLASS, "rounded-[14px] p-6")}>
            <SectionTitle icon={Star}>Diferenciais</SectionTitle>
            <ul className="mt-4 grid gap-3">
              {catalog.differentials.map((differential) => <li key={differential} className="flex gap-3 text-[15px] leading-6 text-[#17201b]"><CheckCircle2 className="mt-1 size-4 shrink-0 text-[#636963]" aria-hidden="true" /><span>{differential}</span></li>)}
            </ul>
          </article>
        ) : null}

        <article id="contato" className={cn(CATALOG_GLASS_SURFACE_CLASS, "scroll-mt-32 rounded-[14px] p-6")}>
          <SectionTitle icon={MessageCircle}>Atendimento</SectionTitle>
          <p className="mt-3 text-[15px] leading-6 text-[#636963]">Fale direto com {catalog.displayName}.</p>
          <ContactRows catalog={catalog} />
          <Button type="button" onClick={onContact} className={cn(CATALOG_PRIMARY_CTA_CLASS, "mt-5 h-11 w-full font-semibold")}>Ver opções de contato</Button>
        </article>
      </aside>
    </section>
  )
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Star; children: string }) {
  void Icon
  return <h2 className="text-[20px] font-medium tracking-[-0.01em] text-[#17201b]">{children}</h2>
}

function ContactRows({ catalog }: { catalog: PublicBrokerCatalogData }) {
  return (
    <div className="mt-4 grid gap-1 text-[15px] text-[#17201b]">
      {catalog.phone ? <a href={`tel:${catalog.phone}`} className="flex min-h-11 items-center gap-2.5 hover:underline hover:underline-offset-4"><Phone className="size-4 text-[#636963]" aria-hidden="true" />{formatPhone(catalog.phone)}</a> : null}
      {catalog.email ? <a href={`mailto:${catalog.email}`} className="flex min-h-11 min-w-0 items-center gap-2.5 hover:underline hover:underline-offset-4"><Mail className="size-4 shrink-0 text-[#636963]" aria-hidden="true" /><span className="truncate">{catalog.email}</span></a> : null}
    </div>
  )
}

export function BrokerContactDialog({ open, onOpenChange, catalog }: { open: boolean; onOpenChange: (open: boolean) => void; catalog: PublicBrokerCatalogData }) {
  const catalogUrl = buildBrokerCatalogUrl(catalog.slug)
  const whatsappUrl = catalog.whatsApp
    ? createWhatsAppUrl(catalog.whatsApp, `Olá, conheci seu catálogo no EME e quero conversar: ${catalogUrl}`)
    : ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("marketplace-shell marketplace-popover max-w-[calc(100%-1.5rem)] rounded-[14px] p-6 sm:max-w-md", CATALOG_DIALOG_SURFACE_CLASS)}>
        <DialogTitle className="text-2xl font-semibold tracking-[-0.04em]">Fale com {catalog.displayName}</DialogTitle>
        <DialogDescription className="text-[#68726c]">Escolha o canal mais conveniente para iniciar o contato.</DialogDescription>
        <ContactRows catalog={catalog} />
        <div className="mt-3 grid gap-2">
          {whatsappUrl ? <Button asChild className={cn(CATALOG_PRIMARY_CTA_CLASS, "h-11 font-semibold")}><a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" />Falar no WhatsApp</a></Button> : null}
          {catalog.email ? <Button asChild variant="ghost" className={cn(CATALOG_SECONDARY_CTA_CLASS, "h-11")}><a href={`mailto:${catalog.email}`}><Mail className="size-4" />Enviar e-mail</a></Button> : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function BrokerCatalogFooterContact({ catalog, onContact }: { catalog: PublicBrokerCatalogData; onContact: () => void }) {
  return (
    <section id="contato" className="eme-catalog-footer-contact relative scroll-mt-32 overflow-hidden rounded-[12px] border border-[#dfe2dc] bg-white px-5 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,.95),0_8px_22px_rgba(57,50,41,.07)] sm:px-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#dce8df] bg-white text-[#0d7137]"><WhatsappGlyph className="size-5" /></span>
          <div><h3 className="font-semibold text-[#172019]">Ainda não encontrou o imóvel ideal?</h3><p className="mt-1 text-sm text-[#717b75]">Receba novas oportunidades diretamente pelo WhatsApp.</p></div>
        </div>
        <Button type="button" onClick={onContact} className="h-11 rounded-full bg-[#153d30] px-5 font-medium text-white hover:bg-[#102f25]">Falar com o corretor <ChevronRight className="size-4 text-[#c99b49]" /></Button>
      </div>
    </section>
  )
}

function getInitials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("")
}
