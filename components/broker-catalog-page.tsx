'use client'

import type { FormEvent, ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Check, Copy, ExternalLink, ImagePlus, Save, Share2, Trash2, Upload } from 'lucide-react'

import { BrokerPageShell } from '@/components/broker-page-shell'
import { BrokerSpecialtyChips } from '@/components/broker-specialty-chips'
import { useBrokerCatalogSettings } from '@/components/use-broker-catalog-settings'
import { useBrokerProperties } from '@/components/use-broker-properties'
import { compressImageToDataUrl } from '@/lib/client-image'
import { buildBrokerCatalogPath, buildBrokerCatalogUrl } from '@/lib/public-catalog-url'

type CatalogMediaKind = 'banner' | 'video'

function parseList(value: string) {
  return [...new Set(value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean))].slice(0, 16)
}

export function BrokerCatalogPage() {
  const { settings, saveSettings, applyPersistedSettings } = useBrokerCatalogSettings()
  const { properties, isLoading } = useBrokerProperties()
  const [draft, setDraft] = useState(settings)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<CatalogMediaKind | null>(null)
  const [feedback, setFeedback] = useState('')
  const [copied, setCopied] = useState(false)
  const [citiesText, setCitiesText] = useState('')
  const [differentialsText, setDifferentialsText] = useState('')
  const [device, setDevice] = useState<'mobile' | 'desktop'>('desktop')
  // Recarrega a página real do catálogo depois de salvar ou enviar mídia.
  const [previewVersion, setPreviewVersion] = useState(0)
  const photoInput = useRef<HTMLInputElement | null>(null)
  const bannerInput = useRef<HTMLInputElement | null>(null)
  const videoInput = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setDraft(settings)
    setCitiesText(settings.cities.join(', '))
    setDifferentialsText(settings.differentials.join('\n'))
  }, [settings])
  const publicPath = useMemo(() => buildBrokerCatalogPath(draft.slug), [draft.slug])
  const publicUrl = useMemo(() => draft.slug ? buildBrokerCatalogUrl(draft.slug) : '', [draft.slug])
  const published = properties.filter((property) => property.published)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || uploading) return
    setSaving(true)
    setFeedback('')
    try {
      const saved = await saveSettings(draft)
      setDraft(saved)
      setPreviewVersion((current) => current + 1)
      setFeedback('Catálogo salvo. A prévia ao lado já mostra a versão nova.')
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function uploadPhoto(file?: File) {
    if (!file) return
    try {
      const photoUrl = await compressImageToDataUrl(file, { maxDimension: 960 })
      setDraft((current) => ({ ...current, photoUrl }))
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível processar esta imagem.')
    }
  }

  async function uploadMedia(kind: CatalogMediaKind, file?: File) {
    if (!file || saving || uploading) return
    setUploading(kind)
    setFeedback('')
    try {
      const body = new FormData()
      body.set('kind', kind)
      body.set('file', file)
      const response = await fetch('/api/brokers/catalog/media', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        body,
      })
      const data = await response.json().catch(() => null) as { mediaUrl?: string; error?: string } | null
      if (!response.ok || !data?.mediaUrl) throw new Error(data?.error ?? 'Não foi possível enviar o arquivo.')
      applyPersistedSettings(
        kind === 'banner' ? { bannerUrl: data.mediaUrl } : { videoUrl: data.mediaUrl },
      )
      setDraft((current) => ({
        ...current,
        ...(kind === 'banner' ? { bannerUrl: data.mediaUrl! } : { videoUrl: data.mediaUrl! }),
      }))
      setPreviewVersion((current) => current + 1)
      setFeedback(kind === 'banner' ? 'Foto do topo enviada e salva.' : 'Vídeo enviado e salvo.')
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo.')
    } finally {
      setUploading(null)
    }
  }

  async function removeMedia(kind: CatalogMediaKind) {
    if (saving || uploading) return
    setUploading(kind)
    setFeedback('')
    try {
      const response = await fetch(`/api/brokers/catalog/media?kind=${kind}`, {
        method: 'DELETE',
        credentials: 'include',
        cache: 'no-store',
      })
      const data = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(data?.error ?? 'Não foi possível remover o arquivo.')
      applyPersistedSettings(kind === 'banner' ? { bannerUrl: '' } : { videoUrl: '' })
      setDraft((current) => ({
        ...current,
        ...(kind === 'banner' ? { bannerUrl: '' } : { videoUrl: '' }),
      }))
      setPreviewVersion((current) => current + 1)
      setFeedback(kind === 'banner' ? 'Foto do topo removida. O catálogo volta a usar a imagem padrão do EME.' : 'Vídeo removido.')
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível remover o arquivo.')
    } finally {
      setUploading(null)
    }
  }

  async function copyLink() {
    if (!publicUrl) return
    await navigator.clipboard.writeText(publicUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  async function shareLink() {
    if (!publicUrl) return
    if (navigator.share) await navigator.share({ title: `Catálogo de ${draft.displayName}`, url: publicUrl }).catch(() => null)
    else await copyLink()
  }

  return (
    <BrokerPageShell title="Catálogo" contentClassName="pb-10">
      <div className="grid gap-6 p-3 sm:p-0">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[2rem] font-light leading-tight tracking-[-0.02em] text-[#17201b]">Seu catálogo</h2>
            <p className="mt-1 text-[15px] text-[#636963]">
              {published.length} {published.length === 1 ? 'imóvel publicado' : 'imóveis publicados'}. Edite à esquerda e veja à direita como o cliente recebe.
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex h-11 min-w-0 max-w-full items-center gap-1 rounded-full border border-[#c9cdc7] bg-white pl-4 pr-1">
              <span className="min-w-0 truncate text-[14px] text-[#17201b]">{publicUrl || 'Defina o endereço do catálogo'}</span>
              <button type="button" disabled={!publicUrl} onClick={() => void copyLink()} className="grid size-9 shrink-0 place-items-center rounded-full text-[#636963] hover:bg-[#f3f5f1] disabled:opacity-40" aria-label="Copiar link">
                {copied ? <Check className="size-4 text-[#138a3e]" /> : <Copy className="size-4" />}
              </button>
            </div>
            <button type="button" disabled={!publicUrl} onClick={() => void shareLink()} className={secondaryButtonClass}><Share2 className="size-4" aria-hidden="true" />Compartilhar</button>
            <Link href={publicPath} target="_blank" aria-disabled={!draft.slug} className={primaryLinkClass}><ExternalLink className="size-4" aria-hidden="true" />Abrir link</Link>
          </div>
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <form onSubmit={submit} className="min-w-0 overflow-hidden rounded-[14px] border border-[#dfe2dc] bg-white">
            <fieldset disabled={saving || uploading !== null} className="contents">
              <EditorSection title="Perfil">
                <div className="flex items-center gap-4">
                  <button type="button" onClick={() => photoInput.current?.click()} className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#eef0ec] text-[#636963] hover:ring-2 hover:ring-[#17201b]" aria-label="Trocar foto do perfil">
                    {draft.photoUrl ? <Image src={draft.photoUrl} alt="" fill sizes="64px" className="object-cover" /> : <ImagePlus className="size-5" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0">
                    <button type="button" onClick={() => photoInput.current?.click()} className="text-[14px] font-medium text-[#17201b] underline underline-offset-4">{draft.photoUrl ? 'Trocar foto' : 'Enviar foto'}</button>
                    <p className="mt-0.5 text-[13px] text-[#636963]">
                      {draft.creci ? `CRECI ${draft.creci}${draft.creciUf ? `, ${draft.creciUf}` : ''}` : 'CRECI não informado'}
                      {draft.creciVerified ? ', verificado' : draft.creciValidationStatus === 'PENDING' ? ', validação pendente' : ''}
                    </p>
                  </div>
                  <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
                </div>
                <Field label="Nome no catálogo"><input required maxLength={120} value={draft.displayName} onChange={(event) => setDraft({ ...draft, displayName: event.target.value })} className={inputClass} /></Field>
                <Field label="Endereço">
                  <div className="flex h-11 items-center overflow-hidden rounded-[10px] border border-[#c9cdc7] bg-white focus-within:border-[#17201b]">
                    <span className="pl-3 text-[14px] text-[#636963]">/catalogo/</span>
                    <input required value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} className="h-full min-w-0 flex-1 pr-3 text-[15px] text-[#17201b] outline-none" />
                  </div>
                </Field>
              </EditorSection>

              <EditorSection title="Foto do topo">
                <div className="relative overflow-hidden rounded-[10px] bg-[#eef0ec]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={draft.bannerUrl || '/marketplace/images/hero-residence.png'} alt="Foto do topo do catálogo" className="block aspect-[3/1] w-full object-cover" />
                </div>
                <p className="text-[13px] text-[#636963]">{draft.bannerUrl ? 'Foto sua, em formato panorâmico.' : 'Sem foto sua, o catálogo usa esta imagem padrão do EME.'}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => bannerInput.current?.click()} className={secondaryButtonClass}><Upload className="size-4" aria-hidden="true" />{uploading === 'banner' ? 'Enviando' : draft.bannerUrl ? 'Trocar foto' : 'Enviar foto'}</button>
                  {draft.bannerUrl ? <button type="button" onClick={() => void removeMedia('banner')} className={dangerButtonClass}><Trash2 className="size-4" aria-hidden="true" />Remover</button> : null}
                  <input ref={bannerInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void uploadMedia('banner', event.target.files?.[0])} />
                </div>
              </EditorSection>

              <EditorSection title="Sobre você">
                <Field label="Apresentação"><textarea maxLength={2500} rows={6} value={draft.bio} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} placeholder="Sua experiência, seu jeito de atender e o mercado em que você atua." className={textareaClass} /></Field>
                <Field label="Diferenciais" hint="um por linha"><textarea rows={4} value={differentialsText} onChange={(event) => { setDifferentialsText(event.target.value); setDraft({ ...draft, differentials: parseList(event.target.value) }) }} placeholder={'Atendimento consultivo\nCuradoria de imóveis'} className={textareaClass} /></Field>
                <div>
                  <p className="text-[14px] font-medium text-[#17201b]">Especialidades</p>
                  <p className="mt-0.5 text-[13px] text-[#636963]">Vêm do seu perfil no Marketplace.</p>
                  <BrokerSpecialtyChips specialties={draft.specialties} compact emptyLabel="Nenhuma especialidade cadastrada no Marketplace." className="mt-2" />
                </div>
              </EditorSection>

              <EditorSection title="Onde você atua">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Anos de atuação"><input type="number" min={0} max={100} value={draft.experienceYears ?? ''} onChange={(event) => setDraft({ ...draft, experienceYears: event.target.value === '' ? null : Number(event.target.value) })} className={inputClass} /></Field>
                  <Field label="Imóveis vendidos"><input type="number" min={0} max={1000000} value={draft.soldProperties ?? ''} onChange={(event) => setDraft({ ...draft, soldProperties: event.target.value === '' ? null : Number(event.target.value) })} className={inputClass} /></Field>
                </div>
                <Field label="Região"><input maxLength={180} value={draft.serviceArea} onChange={(event) => setDraft({ ...draft, serviceArea: event.target.value })} placeholder="Ex.: Zona Norte de Porto Alegre" className={inputClass} /></Field>
                <Field label="Faixa de preço"><input maxLength={120} value={draft.priceRange} onChange={(event) => setDraft({ ...draft, priceRange: event.target.value })} placeholder="Ex.: R$ 400 mil a R$ 2 mi" className={inputClass} /></Field>
                <Field label="Cidades" hint="separe por vírgula"><textarea rows={2} value={citiesText} onChange={(event) => { setCitiesText(event.target.value); setDraft({ ...draft, cities: parseList(event.target.value) }) }} placeholder="Porto Alegre, Canoas, Gravataí" className={textareaClass} /></Field>
              </EditorSection>

              <EditorSection title="Vídeo de apresentação" note="Opcional">
                {draft.videoUrl ? (
                  <div className="flex items-center justify-center overflow-hidden rounded-[10px] bg-[#17201b]">
                    <video src={draft.videoUrl} controls preload="metadata" className="h-auto max-h-[280px] w-auto max-w-full object-contain" />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => videoInput.current?.click()} className={secondaryButtonClass}><Upload className="size-4" aria-hidden="true" />{uploading === 'video' ? 'Enviando' : draft.videoUrl ? 'Trocar vídeo' : 'Enviar vídeo'}</button>
                  {draft.videoUrl ? <button type="button" onClick={() => void removeMedia('video')} className={dangerButtonClass}><Trash2 className="size-4" aria-hidden="true" />Remover</button> : null}
                  <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" onChange={(event) => void uploadMedia('video', event.target.files?.[0])} />
                </div>
                <Field label="Ou cole o link do vídeo" hint="MP4, WebM ou MOV, até 4 MB no envio"><input type="url" value={draft.videoUrl} onChange={(event) => setDraft({ ...draft, videoUrl: event.target.value })} placeholder="https://" className={inputClass} /></Field>
              </EditorSection>

              <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-[#dfe2dc] bg-white p-4">
                <button className="inline-flex h-11 items-center gap-2 rounded-full bg-[#17201b] px-5 text-[15px] font-medium text-[#f6f6f3] transition-colors hover:bg-[#138a3e] disabled:opacity-60"><Save className="size-4" aria-hidden="true" />{saving ? 'Salvando' : 'Salvar e atualizar'}</button>
                {feedback ? <p role="status" className="min-w-0 flex-1 text-[14px] text-[#636963]">{feedback}</p> : null}
              </div>
            </fieldset>
          </form>

          <section aria-labelledby="catalog-preview-title" className="min-w-0 overflow-hidden rounded-[14px] border border-[#dfe2dc] bg-white xl:sticky xl:top-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ebe6] px-5 py-3">
              <div>
                <h3 id="catalog-preview-title" className="text-[17px] font-medium text-[#17201b]">Preview do catálogo</h3>
                <p className="text-[13px] text-[#636963]">É a página real. Salve para ver o que mudou.</p>
              </div>
              <div className="flex gap-1" role="group" aria-label="Tamanho da tela">
                {([['mobile', 'Celular'], ['desktop', 'Computador']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={device === value}
                    onClick={() => setDevice(value)}
                    className={`h-11 rounded-full border px-4 text-[14px] font-medium transition-colors ${device === value ? 'border-[#17201b] bg-[#17201b] text-[#f6f6f3]' : 'border-[#c9cdc7] text-[#17201b] hover:border-[#17201b]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-center bg-[#eef0ec] p-4">
              {draft.slug ? (
                <iframe
                  key={`${publicPath}-${previewVersion}`}
                  title="Catálogo público"
                  src={publicPath}
                  className={`h-[calc(100vh-14rem)] min-h-[560px] rounded-[10px] border border-[#dfe2dc] bg-white ${device === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'}`}
                />
              ) : (
                <p className="py-24 text-center text-[15px] text-[#636963]">Defina o endereço do catálogo para ver a página.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </BrokerPageShell>
  )
}

function EditorSection({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-[#e8ebe6] p-5">
      <h3 className="text-[17px] font-medium text-[#17201b]">
        {title}
        {note ? <span className="ml-2 text-[14px] font-normal text-[#636963]">{note}</span> : null}
      </h3>
      {children}
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block text-[14px] font-medium text-[#17201b]"><span>{label}</span>{hint ? <span className="ml-1.5 font-normal text-[#636963]">{hint}</span> : null}<div className="mt-1.5">{children}</div></label>
}

const inputClass = 'h-11 w-full rounded-[10px] border border-[#c9cdc7] bg-white px-3 text-[15px] text-[#17201b] outline-none transition-colors focus:border-[#17201b]'
const textareaClass = 'w-full resize-y rounded-[10px] border border-[#c9cdc7] bg-white px-3 py-2.5 text-[15px] text-[#17201b] outline-none transition-colors focus:border-[#17201b]'
const secondaryButtonClass = 'inline-flex h-11 items-center gap-2 rounded-full border border-[#c9cdc7] bg-white px-4 text-[14px] font-medium text-[#17201b] transition-colors hover:border-[#17201b] disabled:opacity-50'
const primaryLinkClass = 'inline-flex h-11 items-center gap-2 rounded-full bg-[#17201b] px-5 text-[14px] font-medium text-[#f6f6f3] transition-colors hover:bg-[#138a3e] aria-disabled:pointer-events-none aria-disabled:opacity-50'
const dangerButtonClass = 'inline-flex h-11 items-center gap-2 rounded-full border border-[#f1d7d7] bg-white px-4 text-[14px] font-medium text-[#b42318] transition-colors hover:bg-[#fff7f7] disabled:opacity-50'
