"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowUpRight, CalendarDays, Home, Plus, UserRound } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

import { BrokerPageShell } from "@/components/broker-page-shell"
import { CosLaunchCards } from "@/components/cos-launch-cards"
import { CosLaunchInlineForm } from "@/components/cos-launch-inline-form"
import { CosLaunchOperationHealth } from "@/components/cos-launch-operation-health"
import { CosPromptComposer } from "@/components/cos-prompt-composer"
import { COS_CONVERSATIONS_REFRESH_EVENT } from "@/components/use-cos-conversations"
import { useBrokerProfile } from "@/components/use-broker-profile"
import { cosLaunchMenuGroups } from "@/lib/cos-launch/menu"
import type { CosLaunchAction, CosLaunchCard, CosLaunchForm, CosLaunchResponse } from "@/lib/cos-launch/types"

type Message = {
  id: string
  role: "user" | "assistant"
  text: string
  cards?: CosLaunchCard[]
  form?: CosLaunchForm
  actions?: CosLaunchAction[]
  elapsedMs?: number
}

type PersistedConversationMessage = {
  id: string
  role: "user" | "assistant"
  content: string
}

type ConversationDetailResponse = {
  messages?: PersistedConversationMessage[]
  error?: string
  code?: string
}

type ConversationCreateResponse = {
  conversation?: { id: string }
  error?: string
}

const welcome: Message = {
  id: "welcome",
  role: "assistant",
  text: "Comece por uma das perguntas abaixo ou escreva do seu jeito.",
}
// Perguntas que o COS já resolve com os dados reais (ver lib/cos-launch/intent.ts).
const suggestedQuestions = [
  "Minha agenda de hoje",
  "Quanto recebi este mês?",
  "Próximos recebimentos",
  "Quanto vale minha carteira?",
  "Meus contratos",
  "O que o Dot faz?",
]
const quickActions = [
  { id: "query:properties", label: "Meus imóveis", icon: Home },
  { id: "query:clients", label: "Meus clientes", icon: UserRound },
  { id: "query:agenda", label: "Agenda de hoje", icon: CalendarDays },
  { id: "form:client", label: "Cadastrar cliente", icon: Plus },
]

export function CosLaunchPanel() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const requestedConversationId = searchParams.get("conversa")?.trim() || ""
  const [messages, setMessages] = useState<Message[]>([welcome])
  const [prompt, setPrompt] = useState("")
  const [busy, setBusy] = useState(false)
  const [isConversationLoading, setIsConversationLoading] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const activeConversationIdRef = useRef("")
  const createConversationPromiseRef = useRef<Promise<string> | null>(null)
  const conversationLoadRequestRef = useRef(0)
  const requestInFlightRef = useRef(false)
  const bootstrapStartedRef = useRef(false)
  const skipNextLoadConversationIdRef = useRef("")
  const { profile } = useBrokerProfile()
  const firstName = profile.fullName.trim().split(/\s+/)[0] || "corretor"

  const notifyConversationRefresh = useCallback(() => {
    window.dispatchEvent(new Event(COS_CONVERSATIONS_REFRESH_EVENT))
  }, [])

  const createConversation = useCallback(async () => {
    if (createConversationPromiseRef.current) return createConversationPromiseRef.current

    const creation = (async () => {
      conversationLoadRequestRef.current += 1
      setIsConversationLoading(true)
      const response = await fetch("/api/assistant/eme/conversations", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      })
      const data = (await response.json().catch(() => null)) as ConversationCreateResponse | null
      if (!response.ok || !data?.conversation?.id) {
        throw new Error(data?.error || "Não foi possível criar a conversa.")
      }

      const conversationId = data.conversation.id
      activeConversationIdRef.current = conversationId
      skipNextLoadConversationIdRef.current = conversationId
      setMessages([{ ...welcome, id: crypto.randomUUID() }])
      setFeedback(null)
      router.replace(`/corretor/cos?conversa=${encodeURIComponent(conversationId)}`, { scroll: false })
      notifyConversationRefresh()
      window.setTimeout(() => inputRef.current?.focus(), 0)
      return conversationId
    })()

    createConversationPromiseRef.current = creation
    try {
      return await creation
    } finally {
      if (createConversationPromiseRef.current === creation) createConversationPromiseRef.current = null
      setIsConversationLoading(false)
    }
  }, [notifyConversationRefresh, router])

  const loadConversation = useCallback(async (conversationId: string) => {
    const requestId = ++conversationLoadRequestRef.current
    setIsConversationLoading(true)
    setFeedback(null)
    setMessages([])

    try {
      const response = await fetch(`/api/assistant/eme/conversations/${encodeURIComponent(conversationId)}`, {
        credentials: "include",
        cache: "no-store",
      })
      const data = (await response.json().catch(() => null)) as ConversationDetailResponse | null
      if (!response.ok) {
        if (response.status === 404 && data?.code === "COS_CONVERSATION_NOT_FOUND") {
          activeConversationIdRef.current = ""
          await createConversation()
          return
        }
        throw new Error(data?.error || "Não foi possível abrir a conversa.")
      }
      if (requestId !== conversationLoadRequestRef.current || activeConversationIdRef.current !== conversationId) return

      const restored = (data?.messages ?? []).map<Message>((message) => ({
        id: message.id,
        role: message.role,
        text: message.content,
      }))
      setMessages(restored.length > 0 ? restored : [{ ...welcome, id: crypto.randomUUID() }])
    } catch (error) {
      if (requestId !== conversationLoadRequestRef.current) return
      const message = error instanceof Error ? error.message : "Não foi possível abrir a conversa."
      setMessages([{ ...welcome, id: crypto.randomUUID() }])
      setFeedback(message)
    } finally {
      if (requestId === conversationLoadRequestRef.current) setIsConversationLoading(false)
    }
  }, [createConversation])

  useEffect(() => {
    if (requestedConversationId) {
      activeConversationIdRef.current = requestedConversationId
      if (skipNextLoadConversationIdRef.current === requestedConversationId) {
        skipNextLoadConversationIdRef.current = ""
        return
      }
      void loadConversation(requestedConversationId)
      return
    }

    if (bootstrapStartedRef.current) return
    bootstrapStartedRef.current = true
    void createConversation().catch((error: unknown) => {
      setFeedback(error instanceof Error ? error.message : "Não foi possível criar a conversa.")
    })
  }, [createConversation, loadConversation, requestedConversationId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, busy, isConversationLoading])

  async function request(body: { message?: string; action?: string; payload?: Record<string, unknown> }) {
    if (requestInFlightRef.current) return false
    requestInFlightRef.current = true
    setBusy(true)
    setFeedback(null)
    let conversationId = activeConversationIdRef.current
    try {
      conversationId = conversationId || await createConversation()
      const response = await fetch("/api/cos-launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, conversationId }),
      })
      const data = (await response.json()) as CosLaunchResponse & { error?: string }
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir a solicitação.")

      if (activeConversationIdRef.current === conversationId) {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: data.message,
            cards: data.cards,
            form: data.form,
            actions: data.actions,
            elapsedMs: data.elapsedMs,
          },
        ])
      }
      notifyConversationRefresh()
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível concluir a solicitação."
      if (!conversationId || activeConversationIdRef.current === conversationId) {
        setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: message }])
        setFeedback(message)
      }
      return false
    } finally {
      requestInFlightRef.current = false
      setBusy(false)
    }
  }

  async function submitMessage() {
    const message = prompt.trim()
    if (!message || busy || requestInFlightRef.current) return

    setPrompt("")
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: message }])
    await request({ message })
  }

  async function askQuestion(text: string) {
    if (busy || requestInFlightRef.current) return
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text }])
    await request({ message: text })
  }

  async function runAction(action: string, label?: string) {
    if (busy || requestInFlightRef.current) return

    if (action === "conversation:new") {
      try {
        await createConversation()
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Não foi possível criar a conversa.")
      }
      return
    }

    if (label) {
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: label }])
    }
    await request({ action, message: label })
  }

  async function submitForm(messageId: string, form: CosLaunchForm, payload: Record<string, unknown>) {
    if (busy || requestInFlightRef.current) return
    const success = await request({ action: `submit:${form.kind}`, message: form.submitLabel, payload })
    if (success) {
      setMessages((current) =>
        current.map((message) => (message.id === messageId ? { ...message, form: undefined } : message)),
      )
    }
  }

  return (
    <BrokerPageShell
      title="Dot"
      eyebrow="Portal do corretor"
      subtitle="Operações rápidas com dados reais do EME"
      variant="cos"
      contentClassName="!p-0"
    >
      <div className="relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[#f6f6f3]">
        <CosLaunchOperationHealth />
        <div className="mx-auto flex min-h-0 w-full min-w-0 max-w-6xl flex-1 flex-col px-4 pb-3 pt-2 sm:px-6 lg:pb-4 lg:pt-7 lg:pr-[260px]">
          <header className="mb-5 grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 sm:gap-x-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/dot/dot-eme.webp" alt="" width={80} height={80} className="size-14 object-contain sm:row-span-2 sm:size-20" />
            <h1 className="pr-36 text-[2rem] font-light leading-[1.05] tracking-[-0.03em] text-[#17201b] sm:text-[2.5rem] lg:pr-0">
              Olá, {firstName}.
            </h1>
            <p className="col-span-2 text-[15px] text-[#565c56] sm:col-span-1 sm:col-start-2">Sou o Dot. Pergunte sobre sua agenda, seus clientes ou seus números.</p>
          </header>
          <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {quickActions.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={busy}
                onClick={() => void runAction(item.id, item.label)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#c9cdc7] bg-transparent px-4 text-[14px] font-medium text-[#17201b] transition-colors hover:border-[#17201b] disabled:opacity-50"
              >
                <item.icon className="size-4 text-[#636963]" aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-[#dfe2dc] bg-white px-3 py-3 sm:px-6 sm:py-5">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto pr-2">
                {isConversationLoading ? (
                  <div className="flex w-fit items-center gap-2 px-1 py-2 text-[14px] text-[#636963]">
                    <span className="size-2 animate-pulse rounded-full bg-[#138a3e]" aria-hidden="true" />
                    Carregando a conversa
                  </div>
                ) : messages.map((message) => (
                  <section key={message.id} className={message.role === "user" ? "ml-auto max-w-2xl" : message.id === "welcome" ? "max-w-4xl" : "relative max-w-4xl pl-10"}>
                    {message.role === "assistant" && message.id !== "welcome" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/dot/dot-eme-avatar.webp" alt="" width={32} height={32} className="absolute left-0 top-0 size-8 object-contain" />
                    ) : null}
                    <div
                      className={
                        message.id === "welcome"
                          ? "w-full bg-transparent px-1 py-0.5 text-[15px] leading-6 text-[#636963]"
                          : message.role === "user"
                          ? "ml-auto w-fit rounded-[16px_16px_4px_16px] bg-[#17201b] px-4 py-2.5 text-[15px] text-[#f6f6f3]"
                          : "w-fit max-w-2xl whitespace-pre-line rounded-[4px_16px_16px_16px] border border-[#dfe2dc] bg-[#fafaf8] px-4 py-3 text-[15px] leading-6 text-[#17201b]"
                      }
                    >
                      {message.text}
                      {message.role === "assistant" && typeof message.elapsedMs === "number" ? (
                        <span className="ml-2 text-[13px] text-[#636963]">{message.elapsedMs} ms</span>
                      ) : null}
                    </div>
                    {message.cards?.length ? <div className="mt-3"><CosLaunchCards cards={message.cards} /></div> : null}
                    {message.actions?.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.actions.map((action) =>
                          action.href ? (
                            <Link
                              key={action.id}
                              href={action.href}
                              className="inline-flex min-h-11 items-center rounded-full border border-[#c9cdc7] bg-white px-4 text-[14px] font-medium text-[#17201b] hover:border-[#17201b]"
                            >
                              {action.label}
                            </Link>
                          ) : (
                            <button
                              key={action.id}
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction(action.id, action.label)}
                              className="inline-flex min-h-11 items-center rounded-full border border-[#c9cdc7] bg-white px-4 text-[14px] font-medium text-[#17201b] hover:border-[#17201b]"
                            >
                              {action.label}
                            </button>
                          ),
                        )}
                      </div>
                    ) : null}
                    {message.form ? (
                      <div className="mt-3">
                        <CosLaunchInlineForm
                          form={message.form}
                          busy={busy}
                          onCancel={() =>
                            setMessages((current) =>
                              current.map((item) =>
                                item.id === message.id ? { ...item, form: undefined } : item,
                              ),
                            )
                          }
                          onSubmit={(payload) => submitForm(message.id, message.form!, payload)}
                        />
                      </div>
                    ) : null}
                  </section>
                ))}

                {!isConversationLoading && !messages.some((message) => message.role === "user") ? (
                  <ul className="grid gap-px overflow-hidden rounded-[12px] border border-[#dfe2dc] bg-[#dfe2dc] sm:grid-cols-2" aria-label="Perguntas prontas">
                    {suggestedQuestions.map((question, index) => (
                      <li key={question} className={index >= 4 ? "hidden bg-white sm:block" : "bg-white"}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void askQuestion(question)}
                          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-[15px] text-[#17201b] transition-colors hover:bg-[#fafaf8] disabled:opacity-50"
                        >
                          {question}
                          <ArrowUpRight className="size-4 shrink-0 text-[#636963]" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {busy ? (
                  <div className="flex w-fit items-center gap-2 px-1 py-2 text-[14px] text-[#636963]">
                    <span className="size-2 animate-pulse rounded-full bg-[#138a3e]" aria-hidden="true" />
                    Consultando o EME
                  </div>
                ) : null}
                <div ref={endRef} />
              </div>
            </div>

            <div data-testid="cos-composer-dock" className="sticky bottom-0 z-10 shrink-0 px-0 py-2 sm:px-1">
              <div className="mx-auto max-w-4xl">
                <CosPromptComposer
                  prompt={prompt}
                  setPrompt={setPrompt}
                  onSubmit={submitMessage}
                  onNewConversation={() => runAction("conversation:new")}
                  disabled={busy || isConversationLoading}
                  inputRef={inputRef}
                  feedback={feedback ?? undefined}
                  sticky={false}
                  menuGroups={cosLaunchMenuGroups}
                  attachmentOptions={[]}
                  onMenuAction={(action) => runAction(action.id, action.label)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </BrokerPageShell>
  )
}
