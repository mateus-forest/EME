"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  CheckCircle2,
  Copy,
  Flame,
  Heart,
  ExternalLink,
  Link2,
  RefreshCw,
  Search,
} from "lucide-react"

import { AgencyPageShell } from "@/components/agency-page-shell"
import { PropertyCard } from "@/components/property-card"
import { useAgencyCatalogSettings } from "@/components/use-agency-catalog-settings"
import { useAgencyProfile } from "@/components/use-agency-profile"
import { useAgencyProperties } from "@/components/use-agency-properties"
import { compressImageToDataUrl } from "@/lib/client-image"
import { createWhatsAppUrl } from "@/lib/whatsapp"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

export function AgencyCatalogPage() {
  const { profile } = useAgencyProfile()
  const { settings, saveSettings } = useAgencyCatalogSettings()
  const { properties } = useAgencyProperties()
  const [draftSettings, setDraftSettings] = useState(settings)
  const [saveFeedback, setSaveFeedback] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState(false)
  const [favorites, setFavorites] = useState<string[]>([])
  const [previewSearch, setPreviewSearch] = useState("")
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setDraftSettings(settings)
  }, [settings])

  const catalogUrl = useMemo(() => {
    if (!draftSettings.slug) return ""
    const origin = typeof window === "undefined" ? "" : window.location.origin
    return `${origin}/catalogo/imobiliaria/${draftSettings.slug}`
  }, [draftSettings.slug])
  const publicCatalogPath = useMemo(() => `/catalogo/imobiliaria/${draftSettings.slug}`, [draftSettings.slug])
  const whatsAppUrl = createWhatsAppUrl(
    profile.whatsApp,
    `Olá, tenho interesse no catálogo institucional ${catalogUrl || publicCatalogPath}`,
  )
  const normalizedPreviewSearch = previewSearch.trim().toLowerCase()
  const visibleProperties = useMemo(
    () =>
      properties
        .filter((property) => property.status === "Publicado")
        .filter((property) =>
          normalizedPreviewSearch
            ? property.title.toLowerCase().includes(normalizedPreviewSearch) ||
              property.location.toLowerCase().includes(normalizedPreviewSearch) ||
              property.broker.name.toLowerCase().includes(normalizedPreviewSearch)
            : true,
        ),
    [normalizedPreviewSearch, properties],
  )

  async function copyCatalogLink() {
    if (!catalogUrl) return

    try {
      await navigator.clipboard.writeText(catalogUrl)
      setCopyFeedback(true)
      window.setTimeout(() => setCopyFeedback(false), 1800)
    } catch {
      setCopyFeedback(false)
    }
  }

  function openCatalogLink() {
    if (!draftSettings.slug) return
    window.open(publicCatalogPath, "_blank", "noopener,noreferrer")
  }

  async function handleLogoChange(file: File | null) {
    if (!file) return
    try {
      const logoUrl = await compressImageToDataUrl(file)
      setDraftSettings((current) => ({ ...current, logoUrl }))
      setSaveFeedback("")
    } catch (caughtError) {
      setSaveFeedback(caughtError instanceof Error ? caughtError.message : "Não foi possível preparar o logo.")
    }
  }

  async function handleSaveCatalog() {
    try {
      setIsSaving(true)
      const savedSettings = await saveSettings(draftSettings)
      setDraftSettings(savedSettings)
      setSaveFeedback("Catálogo atualizado.")
    } catch (caughtError) {
      setSaveFeedback(caughtError instanceof Error ? caughtError.message : "Não foi possível salvar o catálogo.")
    } finally {
      setIsSaving(false)
      window.setTimeout(() => setSaveFeedback(""), 2200)
    }
  }

  function toggleFavorite(propertyId: string) {
    setFavorites((current) =>
      current.includes(propertyId) ? current.filter((id) => id !== propertyId) : [...current, propertyId],
    )
  }

  return (
    <AgencyPageShell title="Catálogo da imobiliária" subtitle="Gerencie o catálogo institucional da sua operação">
      <div className="grid gap-6">
        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <Card className="rounded-[1.75rem] border-[#dfe2dc] bg-white py-0 shadow-none">
            <CardHeader className="px-6 py-5">
              <CardTitle className="text-xl text-[#17201b]">Gestão do catálogo institucional</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 p-6 pt-0">
              <div className="grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex flex-col items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => handleLogoChange(event.target.files?.[0] ?? null)}
                  />
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#138a3e]/15 text-xl font-semibold text-[#0f6e31]">
                    {draftSettings.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={draftSettings.logoUrl} alt={draftSettings.displayName} className="h-full w-full object-cover" />
                    ) : (
                      "EP"
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-3 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]"
                  >
                    Trocar logo
                  </Button>
                </div>

                <div className="grid gap-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="grid gap-2">
                      <span className="text-sm font-medium text-[#636963]">Nome da imobiliária</span>
                      <Input
                        value={draftSettings.displayName}
                        onChange={(event) =>
                          setDraftSettings((current) => ({ ...current, displayName: event.target.value }))
                        }
                        className="h-10 rounded-xl border-[#dfe2dc] bg-[#fafaf8] text-[#17201b]"
                      />
                    </label>
                    <label className="grid gap-2">
                      <span className="text-sm font-medium text-[#636963]">Link do catálogo</span>
                      <div className="flex min-w-0 flex-col gap-3">
                        <div className="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row">
                          <div className="flex h-10 w-full min-w-0 items-center gap-2 rounded-xl border border-[#dfe2dc] bg-[#fafaf8] px-3 text-sm text-[#636963] sm:w-auto sm:shrink-0">
                            <Link2 className="size-4 text-[#636963]" />
                            <span>/catalogo/imobiliaria/</span>
                          </div>
                          <div className="flex min-w-0 flex-1 items-center rounded-xl border border-[#dfe2dc] bg-[#fafaf8] px-3">
                            <input
                              value={draftSettings.slug}
                              onChange={(event) =>
                                setDraftSettings((current) => ({ ...current, slug: sanitizeSlug(event.target.value) }))
                              }
                              className="h-10 min-w-0 flex-1 truncate bg-transparent text-sm text-[#17201b] outline-none placeholder:text-[#636963]"
                              placeholder="nome-da-imobiliaria"
                            />
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                          <Button type="button" variant="ghost" onClick={copyCatalogLink} className="h-9 w-full rounded-xl border border-[#dfe2dc] bg-[#fafaf8] px-4 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b] sm:w-auto sm:rounded-full" disabled={!draftSettings.slug}>
                            <Copy className="size-4" />
                            {copyFeedback ? "Link copiado" : "Copiar link"}
                          </Button>
                          <Button type="button" variant="ghost" onClick={openCatalogLink} className="h-9 w-full rounded-xl border border-[#dfe2dc] bg-[#fafaf8] px-4 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b] sm:w-auto sm:rounded-full" disabled={!draftSettings.slug}>
                            <ExternalLink className="size-4" />
                            Abrir catálogo
                          </Button>
                        </div>
                      </div>
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-sm font-medium text-[#636963]">Descrição institucional</span>
                    <Textarea
                      value={draftSettings.description}
                      onChange={(event) =>
                        setDraftSettings((current) => ({ ...current, description: event.target.value }))
                      }
                      className="min-h-24 rounded-[1rem] border-[#dfe2dc] bg-[#fafaf8] text-[#17201b]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      onClick={handleSaveCatalog}
                      disabled={isSaving}
                      className="h-10 rounded-xl bg-[#17201b] px-4 text-sm font-semibold text-white transition-all hover:bg-[#138a3e] hover:shadow-[#138a3e]/30"
                    >
                      {isSaving ? "Salvando..." : "Salvar alterações"}
                    </Button>
                    {saveFeedback && <p className="text-sm text-[#0f6e31]">{saveFeedback}</p>}
                  </div>
                </div>
              </div>

              <div className="rounded-[1.25rem] border border-[#dfe2dc] bg-[#fafaf8] p-4">
                <p className="text-xs text-[#636963]">URL pública</p>
                <div className="mt-2 flex min-w-0 items-center gap-2 rounded-xl border border-[#dfe2dc] bg-[#fafaf8] px-3 py-2.5">
                  <Link2 className="size-4 shrink-0 text-[#636963]" />
                  <p className="min-w-0 truncate text-base font-medium text-[#17201b]">{catalogUrl || "Slug indisponível no momento"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            <Card className="rounded-[1.5rem] border-[#dfe2dc] bg-white py-0 shadow-none">
              <CardContent className="flex flex-wrap items-center gap-3 p-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#138a3e]/20 bg-[#138a3e]/10 px-3 py-1.5 text-sm text-[#0f6e31]">
                  <CheckCircle2 className="size-4" />
                  Catálogo ativo
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-3 py-1.5 text-sm text-[#636963]">
                  <RefreshCw className="size-4" />
                  Catálogo sincronizado
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-[#dfe2dc] bg-white p-5 shadow-none sm:p-6">
          <div className="flex flex-col gap-5 border-b border-[#dfe2dc] pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs text-[#636963]">Preview público</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#17201b]">Catálogo institucional</h2>
              <p className="mt-2 text-sm leading-6 text-[#636963]">A prévia abaixo usa seu link público e mostra os imóveis publicados da sua imobiliária.</p>
            </div>

            <Button type="button" variant="ghost" onClick={openCatalogLink} className="h-10 rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-5 text-[#636963] hover:bg-[#eef0ec] hover:text-[#17201b]" disabled={!draftSettings.slug}>
              Ver como cliente
            </Button>
          </div>

          <div className="mt-6 rounded-[1.5rem] border border-[#dfe2dc] bg-[#f6f6f3] p-5 sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-[#138a3e]/15 text-lg font-semibold text-[#0f6e31]">
                  {draftSettings.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draftSettings.logoUrl} alt={draftSettings.displayName} className="h-full w-full object-cover" />
                  ) : (
                    "EP"
                  )}
                </div>
                <div>
                  <p className="text-lg font-semibold text-[#17201b]">{draftSettings.displayName}</p>
                  <p className="mt-1 max-w-2xl text-sm text-[#636963]">{draftSettings.description || "Catálogo público com imóveis reais publicados pela sua operação."}</p>
                </div>
              </div>

              <Button asChild className="h-10 rounded-full bg-[#25D366] px-5 text-sm font-semibold text-[#17201b] hover:bg-[#2fe06f]">
                <a href={whatsAppUrl} target="_blank" rel="noreferrer">Falar no WhatsApp</a>
              </Button>
            </div>

            <div className="mt-5 max-w-xl">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#636963]" />
                <Input
                  value={previewSearch}
                  onChange={(event) => setPreviewSearch(event.target.value)}
                  placeholder="Buscar imóvel"
                  className="h-11 rounded-full border-[#dfe2dc] bg-[#fafaf8] pl-11 text-sm text-[#17201b] placeholder:text-[#636963]"
                />
              </div>
            </div>

            {normalizedPreviewSearch && (
              <div className="mt-4 rounded-[1.25rem] border border-[#dfe2dc] bg-[#fafaf8] px-4 py-3 text-sm text-[#636963]">
                Filtrando resultados...
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {visibleProperties.map((property) => (
                <PropertyCard
                  key={property.id}
                  title={property.title}
                  location={property.location}
                  price={property.price}
                  bedrooms={property.bedrooms}
                  bathrooms={property.bathrooms}
                  parking={property.parking}
                  image={property.image}
                  imageSeed={property.id}
                  status={property.status}
                  statusTone="published"
                  badges={
                    <div className="flex items-center gap-1 rounded-full bg-[#17201b]/5 px-2 py-1-sm">
                      <Flame className="h-3 w-3 text-orange-400" />
                      <span className="text-[10px] text-[#17201b]">Publicado</span>
                    </div>
                  }
                  imageActions={
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        toggleFavorite(property.id)
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white transition-colors hover:bg-[#17201b]/5"
                    >
                      <Heart className={`h-4 w-4 ${favorites.includes(property.id) ? "fill-[#138a3e] text-[#0f6e31]" : "text-[#17201b]"}`} />
                    </button>
                  }
                  meta={
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full border border-[#dfe2dc] bg-[#fafaf8] px-3 py-1 text-xs text-[#636963]">
                        Publicado por {property.broker.name}
                      </span>
                    </div>
                  }
                  footer={
                    <Button asChild className="h-10 w-full rounded-full bg-[#25D366] text-sm font-semibold text-[#17201b] hover:bg-[#2fe06f]">
                      <a href={whatsAppUrl} target="_blank" rel="noreferrer">Falar no WhatsApp</a>
                    </Button>
                  }
                />
              ))}
            </div>

            {visibleProperties.length === 0 && (
              <div className="mt-6 rounded-[1.25rem] border border-[#dfe2dc] bg-[#fafaf8] px-4 py-6 text-center text-sm text-[#636963]">
                Nenhum imóvel encontrado.
              </div>
            )}
          </div>
        </section>
      </div>
    </AgencyPageShell>
  )
}

function sanitizeSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}
