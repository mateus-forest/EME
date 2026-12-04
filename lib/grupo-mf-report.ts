/**
 * Relatório agregado para o painel da holding (Grupo MF).
 *
 * Módulo puro: não importa Prisma nem nada do Next, para poder ser testado com
 * `node --test` usando uma fonte de dados falsa. A rota
 * `app/api/grupo-mf/relatorio/route.ts` só injeta as consultas reais.
 *
 * Regras do contrato (iguais em todos os produtos do grupo):
 * - chave em `GRUPO_MF_REPORT_KEY`; ausente ou com menos de 32 caracteres → 503
 *   sem tocar no banco (rota fechada);
 * - `Authorization: Bearer <chave>` comparado em tempo constante; errado → 401;
 * - apenas GET;
 * - corpo só com inteiros agregados (nunca nome, e-mail, telefone ou id);
 * - tabela inexistente ou fonte externa indisponível (`GrupoMfMetricUnavailable`)
 *   → a métrica é omitida; qualquer outro erro → 5xx;
 *   nenhuma métrica calculável → 5xx (nunca devolvemos zeros inventados).
 */
import { timingSafeEqual } from "node:crypto"

export const GRUPO_MF_REPORT_VERSION = 1
export const GRUPO_MF_REPORT_SOURCE = "EME · API"
export const GRUPO_MF_REPORT_MIN_KEY_LENGTH = 32
export const GRUPO_MF_REPORT_MAX_BODY_BYTES = 12 * 1024

/** Cada métrica é uma função assíncrona que devolve um inteiro agregado. */
export type GrupoMfMetricLoader = () => Promise<number>
export type GrupoMfMetricSource = Record<string, GrupoMfMetricLoader>

export type GrupoMfReportBody = {
  version: number
  source: string
  capturedAt: string
  metrics: Record<string, number>
}

export type GrupoMfReportResponse = {
  status: number
  headers: Record<string, string>
  body: GrupoMfReportBody | { error: string }
}

export type GrupoMfReportRequest = {
  method: string
  authorization: string | null
  configuredKey: string | undefined
  /** Fábrica preguiçosa: só é chamada depois que a autenticação passou. */
  loadSource: (now: Date) => GrupoMfMetricSource
  now?: () => Date
}

const BASE_HEADERS = { "Cache-Control": "no-store" } as const
const METRIC_KEY_PATTERN = /^[a-z][A-Za-z0-9]*$/

function reply(status: number, body: GrupoMfReportResponse["body"], extra: Record<string, string> = {}): GrupoMfReportResponse {
  return { status, headers: { ...BASE_HEADERS, ...extra }, body }
}

/** A rota só abre quando a chave existe e tem tamanho mínimo. */
export function isGrupoMfReportOpen(configuredKey: string | undefined): configuredKey is string {
  return typeof configuredKey === "string" && configuredKey.length >= GRUPO_MF_REPORT_MIN_KEY_LENGTH
}

/** Compara o bearer recebido com a chave em tempo constante. */
export function isGrupoMfBearerValid(authorization: string | null, configuredKey: string): boolean {
  if (!authorization) return false
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim())
  if (!match) return false
  const received = Buffer.from(match[1].trim(), "utf8")
  const expected = Buffer.from(configuredKey, "utf8")
  // timingSafeEqual exige o mesmo tamanho; a checagem de tamanho vem antes.
  if (received.length !== expected.length) return false
  return timingSafeEqual(received, expected)
}

/**
 * Tabela inexistente (migração ainda não aplicada): a métrica é omitida.
 * Cobre o código do Prisma (P2021), o do Postgres (42P01) e o formato do
 * driver adapter (`TableDoesNotExist`).
 */
export function isMissingTableError(error: unknown): boolean {
  const seen = new Set<unknown>()
  let current: unknown = error
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current)
    const record = current as Record<string, unknown>
    if (record.code === "P2021" || record.code === "42P01") return true
    if (record.kind === "TableDoesNotExist") return true
    const meta = record.meta as Record<string, unknown> | undefined
    const driverError = meta?.driverAdapterError as Record<string, unknown> | undefined
    current = driverError?.cause ?? driverError ?? record.cause
  }
  return false
}

/**
 * Lançado por uma métrica cuja fonte está fora do ar ou não configurada (ex.:
 * Stripe sem chave de produção). A métrica é omitida, sem derrubar o relatório.
 */
export class GrupoMfMetricUnavailable extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GrupoMfMetricUnavailable"
  }
}

export class GrupoMfReportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "GrupoMfReportError"
  }
}

/** Executa as consultas e monta só os inteiros agregados. */
export async function collectGrupoMfMetrics(source: GrupoMfMetricSource): Promise<Record<string, number>> {
  const metrics: Record<string, number> = {}
  // Sequencial de propósito: em produção o pool do Postgres tem 1 conexão.
  for (const [key, load] of Object.entries(source)) {
    if (!METRIC_KEY_PATTERN.test(key)) throw new GrupoMfReportError(`Chave de métrica inválida: ${key}`)
    let value: number
    try {
      value = await load()
    } catch (error) {
      if (isMissingTableError(error) || error instanceof GrupoMfMetricUnavailable) continue
      throw error
    }
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
      throw new GrupoMfReportError(`Valor inválido para a métrica ${key}`)
    }
    metrics[key] = value
  }
  if (Object.keys(metrics).length === 0) throw new GrupoMfReportError("Nenhuma métrica disponível")
  return metrics
}

export async function handleGrupoMfReportRequest(request: GrupoMfReportRequest): Promise<GrupoMfReportResponse> {
  // Rota fechada: sem chave configurada não lemos nada, nem o cabeçalho.
  if (!isGrupoMfReportOpen(request.configuredKey)) {
    return reply(503, { error: "Relatório indisponível." })
  }
  if (request.method.toUpperCase() !== "GET") {
    return reply(405, { error: "Método não permitido." }, { Allow: "GET" })
  }
  if (!isGrupoMfBearerValid(request.authorization, request.configuredKey)) {
    return reply(401, { error: "Não autorizado." }, { "WWW-Authenticate": "Bearer" })
  }

  const capturedAt = (request.now ?? (() => new Date()))()
  let metrics: Record<string, number>
  try {
    metrics = await collectGrupoMfMetrics(request.loadSource(capturedAt))
  } catch (error) {
    // Só o tipo do erro vai para o log; nada de dados de clientes.
    console.error("[grupo-mf][relatorio] falha ao calcular métricas", {
      name: error instanceof Error ? error.name : typeof error,
      code: error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : undefined,
    })
    return reply(500, { error: "Falha ao calcular o relatório." })
  }

  const body: GrupoMfReportBody = {
    version: GRUPO_MF_REPORT_VERSION,
    source: GRUPO_MF_REPORT_SOURCE,
    capturedAt: capturedAt.toISOString(),
    metrics,
  }
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > GRUPO_MF_REPORT_MAX_BODY_BYTES) {
    return reply(500, { error: "Relatório excede o tamanho máximo." })
  }
  return reply(200, body)
}

/**
 * Início do mês corrente no horário de São Paulo, como instante UTC.
 * O Brasil não adota horário de verão desde 2019, então o fuso é fixo em -03:00.
 */
export function startOfMonthSaoPaulo(now: Date): Date {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now)
  const year = Number(parts.find((part) => part.type === "year")?.value)
  const month = Number(parts.find((part) => part.type === "month")?.value)
  return new Date(Date.UTC(year, month - 1, 1, 3, 0, 0, 0))
}

export function daysAgo(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
}
