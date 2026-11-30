"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Edit3, MoreHorizontal, RotateCcw, XCircle } from "lucide-react"

import {
  appointments,
  type Appointment,
  type AppointmentDraft,
  type AppointmentFilter,
  type AppointmentStatus,
  type AppointmentType,
} from "@/lib/appointments-client"
import ui from "@/components/portal-premium/portal-premium.module.css"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const filters: Array<{ label: string; value: AppointmentFilter }> = [
  { label: "Hoje", value: "today" },
  { label: "Amanhã", value: "tomorrow" },
  { label: "Semana", value: "week" },
  { label: "Todos", value: "all" },
]

const appointmentTypeLabels: Record<AppointmentType, string> = {
  visit: "Visita",
  reminder: "Lembrete",
  event: "Evento",
  task: "Tarefa",
}

const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  pending: "Pendente",
  done: "Concluído",
  cancelled: "Cancelado",
}

function createEmptyDraft() {
  return {
    title: "",
    type: "visit" as AppointmentType,
    date: new Date().toISOString().slice(0, 10),
    time: "",
    notes: "",
  }
}

export function BrokerAgendaPage() {
  const [events, setEvents] = useState<Appointment[]>([])
  const [filter, setFilter] = useState<AppointmentFilter>("today")
  const [feedback, setFeedback] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<AppointmentDraft>(createEmptyDraft())
  const eventsRequestRef = useRef<{ id: number; controller: AbortController } | null>(null)

  const loadEvents = useCallback(async (nextFilter: AppointmentFilter) => {
    eventsRequestRef.current?.controller.abort()
    const request = {
      id: (eventsRequestRef.current?.id ?? 0) + 1,
      controller: new AbortController(),
    }
    eventsRequestRef.current = request
    setIsLoading(true)
    setFeedback("")
    try {
      const loadedEvents = await appointments.list(nextFilter, request.controller.signal)
      if (eventsRequestRef.current?.id !== request.id) return
      setEvents(loadedEvents)
    } catch (error) {
      if (request.controller.signal.aborted || eventsRequestRef.current?.id !== request.id) return
      setFeedback(error instanceof Error ? error.message : "Não foi possível carregar os compromissos.")
    } finally {
      if (eventsRequestRef.current?.id === request.id) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadEvents(filter)
    return () => eventsRequestRef.current?.controller.abort()
  }, [filter, loadEvents])

  const metrics = useMemo(() => {
    const pending = events.filter((event) => event.status === "pending").length
    const done = events.filter((event) => event.status === "done").length
    const cancelled = events.filter((event) => event.status === "cancelled").length

    return [
      { label: "Pendentes", value: String(pending), tone: "text-[#138a3e]" },
      { label: "Concluídos", value: String(done), tone: "text-[#17201b]" },
      { label: "Cancelados", value: String(cancelled), tone: "text-[#636963]" },
    ]
  }, [events])

  const isEditing = Boolean(editingId)
  const nextUpcoming = useMemo(
    () => events.find((event) => event.status === "pending") ?? null,
    [events],
  )

  function resetForm() {
    setEditingId(null)
    setDraft(createEmptyDraft())
  }

  function startEditing(event: Appointment) {
    setEditingId(event.id)
    setDraft({
      title: event.title,
      type: event.type,
      date: event.date,
      time: event.time,
      notes: event.notes,
    })
    setFeedback("")
  }

  async function submitForm() {
    if (!draft.title.trim()) {
      setFeedback("Informe o compromisso.")
      return
    }

    setIsSaving(true)
    setFeedback("")

    try {
      const savedEvent = editingId
        ? await appointments.update(editingId, draft)
        : await appointments.create(draft)

      setEvents((current) => {
        if (!editingId) {
          return sortAppointments([savedEvent, ...current])
        }
        return sortAppointments(current.map((event) => (event.id === savedEvent.id ? savedEvent : event)))
      })

      setFeedback(editingId ? "Compromisso atualizado." : "Compromisso criado.")
      resetForm()
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Não foi possível salvar o compromisso.")
    } finally {
      setIsSaving(false)
    }
  }

  async function updateStatus(id: string, action: "complete" | "cancel" | "reopen") {
    setFeedback("")

    try {
      const updatedEvent =
        action === "complete"
          ? await appointments.complete(id)
          : action === "cancel"
            ? await appointments.cancel(id)
            : await appointments.update(id, { status: "pending" })

      setEvents((current) => sortAppointments(current.map((event) => (event.id === updatedEvent.id ? updatedEvent : event))))
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Não foi possível atualizar o compromisso.")
    }
  }

  const groups = useMemo(() => {
    const byDate = new Map<string, Appointment[]>()
    for (const event of events) {
      const list = byDate.get(event.date) ?? []
      list.push(event)
      byDate.set(event.date, list)
    }
    return [...byDate.entries()]
  }, [events])

  const summary = metrics
    .filter((item) => item.value !== "0")
    .map((item) => `${item.value} ${item.label.toLowerCase()}`)
    .join(", ")

  return (
    <section className={`${ui.scope} ${ui.agenda}`}>
      <div className={ui.agendaMain}>
        {nextUpcoming ? (
          <div className={ui.next}>
            <p className={ui.nextLabel}>Próximo compromisso</p>
            <p className={ui.nextTitle}>{nextUpcoming.title}</p>
            <p className={ui.nextMeta}>
              {formatAppointmentDate(nextUpcoming.date, nextUpcoming.time)}
              {nextUpcoming.leadName ? `, com ${nextUpcoming.leadName}` : ""}
              {nextUpcoming.propertyTitle ? `, ${nextUpcoming.propertyTitle}` : ""}
            </p>
          </div>
        ) : null}

        <div className={ui.tabs} role="group" aria-label="Período da agenda">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              className={ui.tab}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p role="status" aria-live="polite" className={feedback ? "text-sm text-[#17201b]" : "sr-only"}>
          {feedback}
        </p>

        <section className={ui.frame} aria-label="Compromissos" aria-busy={isLoading}>
          {isLoading ? (
            <div aria-label="Carregando compromissos">
              {[0, 1, 2].map((index) => (
                <div key={index} className={ui.skeleton} />
              ))}
            </div>
          ) : events.length > 0 ? (
            groups.map(([date, dayEvents]) => (
              <div key={date}>
                <h2 className={ui.dayHeader}>{formatDayHeader(date)}</h2>
                <ul className={ui.slots}>
                  {dayEvents.map((event) => (
                    <li key={event.id} className={ui.slot} data-status={event.status}>
                      <time className={ui.slotTime}>{event.time || "Dia todo"}</time>
                      <div className={ui.slotBody}>
                        <p className={ui.slotTitle}>{event.title}</p>
                        <p className={ui.slotMeta}>
                          {[appointmentTypeLabels[event.type], event.leadName, event.propertyTitle].filter(Boolean).join(", ")}
                        </p>
                        {event.notes ? <p className={ui.slotNotes}>{event.notes}</p> : null}
                        {event.status !== "pending" ? (
                          <span className={ui.stage} data-tone={event.status === "done" ? "done" : "none"}>
                            {appointmentStatusLabels[event.status]}
                          </span>
                        ) : null}
                      </div>
                      <div className={ui.slotActions}>
                        {event.status === "pending" ? (
                          <button type="button" className={ui.pageButton} onClick={() => updateStatus(event.id, "complete")}>
                            Concluir
                          </button>
                        ) : null}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className={ui.iconButton}>
                              <MoreHorizontal className="size-4" aria-hidden="true" />
                              <span className="sr-only">Mais ações para {event.title}</span>
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl border-black/[0.07] bg-white p-1.5 text-[#17201b]">
                            <DropdownMenuItem className="min-h-11 rounded-lg" onSelect={() => startEditing(event)}>
                              <Edit3 className="size-4" />Editar
                            </DropdownMenuItem>
                            {event.status === "pending" ? (
                              <DropdownMenuItem className="min-h-11 rounded-lg" onSelect={() => updateStatus(event.id, "cancel")}>
                                <XCircle className="size-4" />Cancelar compromisso
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem className="min-h-11 rounded-lg" onSelect={() => updateStatus(event.id, "reopen")}>
                                <RotateCcw className="size-4" />Reabrir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <EmptyAppointmentsState filter={filter} />
          )}
          <div className={ui.footer}>
            <span>
              {isLoading
                ? "Carregando"
                : `${events.length} ${events.length === 1 ? "compromisso" : "compromissos"}${summary ? `: ${summary}` : ""}`}
            </span>
          </div>
        </section>
      </div>

      <aside className={ui.formCard} aria-labelledby="agenda-form-title">
        <h2 id="agenda-form-title" className={ui.formTitle}>{isEditing ? "Editar compromisso" : "Novo compromisso"}</h2>
        <p className={ui.formHint}>
          {isEditing ? "Altere só o necessário. O resto da agenda fica como está." : "Título, data e horário bastam para começar."}
        </p>
        <form
          className={ui.form}
          onSubmit={(event) => {
            event.preventDefault()
            void submitForm()
          }}
        >
          <label className={ui.field}>
            <span>Compromisso</span>
            <input
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              placeholder="Ex.: visita com Clara na Casa do Bosque"
            />
          </label>
          <label className={ui.field}>
            <span>Tipo</span>
            <select
              value={draft.type}
              onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value as AppointmentType }))}
            >
              {Object.entries(appointmentTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className={ui.fieldRow}>
            <label className={ui.field}>
              <span>Data</span>
              <input
                type="date"
                value={draft.date}
                onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
              />
            </label>
            <label className={ui.field}>
              <span>Horário</span>
              <input
                type="time"
                value={draft.time}
                onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}
              />
            </label>
          </div>
          <label className={ui.field}>
            <span>Observação</span>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
              placeholder="Opcional"
            />
          </label>
          <div className={ui.formActions}>
            <button type="submit" className={ui.primaryButton} disabled={isSaving}>
              {isSaving ? "Salvando" : isEditing ? "Salvar alterações" : "Criar compromisso"}
            </button>
            {isEditing ? (
              <button type="button" className={ui.pageButton} onClick={resetForm}>
                Cancelar edição
              </button>
            ) : null}
          </div>
        </form>
      </aside>
    </section>
  )
}

function sortAppointments(events: Appointment[]) {
  return [...events].sort((left, right) => {
    const leftKey = `${left.date} ${left.time || "99:99"}`
    const rightKey = `${right.date} ${right.time || "99:99"}`
    return leftKey.localeCompare(rightKey)
  })
}

function formatAppointmentDate(dateValue: string, time: string) {
  const date = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(date.getTime())) return time || "Data não informada"

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)

  const label =
    date.getTime() === today.getTime()
      ? "Hoje"
      : date.getTime() === tomorrow.getTime()
        ? "Amanhã"
        : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })

  return `${label}${time ? ` às ${time}` : ""}`
}

function formatDayHeader(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(date.getTime())) return "Sem data"
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const weekday = date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
  if (date.getTime() === today.getTime()) return `Hoje, ${weekday}`
  if (date.getTime() === tomorrow.getTime()) return `Amanhã, ${weekday}`
  return weekday.charAt(0).toUpperCase() + weekday.slice(1)
}

function EmptyAppointmentsState({ filter }: { filter: AppointmentFilter }) {
  const message =
    filter === "today"
      ? "Nenhum compromisso para hoje."
      : filter === "tomorrow"
        ? "Nenhum compromisso para amanhã."
        : filter === "week"
          ? "Sua semana está livre por enquanto."
          : "Nenhum compromisso cadastrado ainda."

  return (
    <div className={ui.empty}>
      <b>{message}</b>
      Crie um compromisso no formulário ao lado para ele aparecer aqui.
    </div>
  )
}
