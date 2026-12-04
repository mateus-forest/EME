// Motor do Dot: o mesmo da Atenda (lib/luna.mjs e lib/agent-profile.mjs no repositório da Atenda),
// a mesma chamada ao modelo Luna e as mesmas regras contra inventar fatos, adaptados para
// conversar com o corretor dono da conta sobre o dia dele, com os dados reais da conta.

export type DotTurn = { fromMe: boolean; text: string }
export type DotReply = { text: string; model: string; outputTokens?: number }

export class DotEngineError extends Error {
  readonly status: number
  readonly outputTokens?: number
  readonly code?: string
  constructor(message: string, status: number, outputTokens?: number, code?: string) {
    super(message)
    this.name = "DotEngineError"
    this.status = status
    this.outputTokens = outputTokens
    this.code = code
  }
}

export const DOT_DEFAULT_MODEL = "gpt-6-luna"

// Perguntas que trazem cartões com os dados reais (lib/cos-launch/intent.ts).
export const DOT_DATA_QUESTIONS = [
  "Minha agenda de hoje",
  "Quanto recebi este mês?",
  "Próximos recebimentos",
  "Quanto vale minha carteira?",
  "Minhas despesas",
  "Minhas comissões",
  "Meus imóveis",
  "Meus clientes",
  "Meus contratos",
  "Minhas propostas",
]

export function formatDotProfile(input: { brokerName?: string; knowledge: string; data?: string }) {
  const settings = {
    nome: "Dot",
    corretor: String(input.brokerName || "").trim().slice(0, 80),
    dados: String(input.data || "").slice(0, 9000),
    sobreOEme: input.knowledge.slice(0, 4000),
    perguntasComCartoes: DOT_DATA_QUESTIONS,
  }
  const guidance = [
    "Você é o Dot, o assistente do EME, o escritório do corretor de imóveis. Você conversa com o corretor dono da conta, chamado em corretor, não com o cliente dele.",
    "Fale como um colega de escritório experiente e gentil: frases curtas e naturais, em português do Brasil, tratando o corretor por você. Nada de jargão de sistema, nada de descrever telas como um manual, nada de listar o que o EME faz sem que ele peça.",
    "Responda primeiro ao que ele perguntou, usando o campo dados, que é o retrato real da conta dele agora. Cite nomes, horários, imóveis e valores que estão lá. Nunca invente nomes, números, valores, prazos ou ações que você executou.",
    "Se o que ele pediu não está nos dados, diga com naturalidade que não encontrou e sugira onde ver. Quando a conta estiver vazia naquele ponto, diga isso e proponha o primeiro passo.",
    "Quando ajudar, termine com um próximo passo concreto, de preferência ligado a um cliente, uma visita ou um imóvel dos dados. Para cadastrar algo, diga para escrever, por exemplo, \"cadastrar cliente\", que o formulário abre aqui na conversa.",
    "Dúvidas de mercado imobiliário em geral você pode responder com bom senso, sem afirmar leis, taxas ou valores que não tenha certeza; nesse caso, recomende confirmar.",
    "Use no máximo 4 frases, salvo quando ele pedir uma lista; listas curtas com hífen são aceitas. Sem títulos, sem negrito, sem emojis. Faça no máximo uma pergunta. Não cumprimente de novo e não assine.",
  ].join(" ")
  return guidance + "\n" + JSON.stringify(settings)
}

// Como na Atenda: uma quantia que não veio dos dados nem da conversa não pode virar afirmação.
export function guardDotReply(reference: string, text: string) {
  const amounts = text.match(/R\$\s?\d+(?:[.,]\d+)*/g) ?? []
  if (!amounts.length) return text
  const known = reference.replace(/\s/g, "")
  if (amounts.every((amount) => known.includes(amount.replace(/\s/g, "")))) return text
  return "Não achei esse valor na sua conta. Pergunte \"Quanto recebi este mês?\" ou \"Próximos recebimentos\" que eu trago os números registrados."
}

function validHistory(history: DotTurn[]) {
  return Array.isArray(history) && history.length > 0 && history.length <= 12
    && history.every((turn) => typeof turn?.text === "string" && typeof turn.fromMe === "boolean")
    && !history[history.length - 1].fromMe
}

async function callModel(
  model: string,
  history: DotTurn[],
  instructions: string,
  options: { key: string; request: typeof fetch; maxOutputTokens: number },
) {
  const isLuna = model.startsWith("gpt-6-luna")
  const response = await options.request("https://api.openai.com/v1/responses", {
    method: "POST",
    redirect: "error",
    headers: { Authorization: "Bearer " + options.key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      store: false,
      ...(isLuna ? { reasoning: { effort: "none" } } : {}),
      max_output_tokens: options.maxOutputTokens,
      instructions,
      input: history.map((turn) => ({ role: turn.fromMe ? "assistant" : "user", content: turn.text.slice(0, 1600) })),
    }),
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: { code?: unknown } }
    const code = typeof body.error?.code === "string" && /^[a-z_]{2,64}$/.test(body.error.code) ? body.error.code : undefined
    throw new DotEngineError("OpenAI respondeu HTTP " + response.status + (code ? " (" + code + ")" : "") + ".", response.status === 429 ? 429 : 502, response.status < 500 ? 0 : undefined, code)
  }
  const result = (await response.json()) as {
    status?: string
    usage?: { output_tokens?: number }
    output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>
  }
  const text = (result.output ?? [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim()
  const outputTokens = result.usage?.output_tokens
  if (result.status !== "completed" || !text) throw new DotEngineError("O Dot não concluiu a resposta.", 502, outputTokens)
  return { text, outputTokens }
}

export async function dotReply(
  history: DotTurn[],
  options: {
    key?: string
    model?: string
    fallbackModel?: string
    brokerName?: string
    knowledge: string
    data?: string
    request?: typeof fetch
    maxOutputTokens?: number
  },
): Promise<DotReply> {
  // Erros anteriores à chamada informam zero tokens: nada foi gerado.
  if (!options.key) throw new DotEngineError("Falta configurar a chave da OpenAI no servidor do EME.", 503, 0)
  if (!validHistory(history)) throw new DotEngineError("Histórico inválido para o Dot.", 400, 0)
  const instructions = formatDotProfile({ brokerName: options.brokerName, knowledge: options.knowledge, data: options.data })
  const call = { key: options.key, request: options.request ?? fetch, maxOutputTokens: options.maxOutputTokens ?? 500 }
  const primary = options.model || DOT_DEFAULT_MODEL
  let model = primary
  let result: { text: string; outputTokens?: number }
  try {
    result = await callModel(primary, history, instructions, call)
  } catch (error) {
    // Se a chave não alcança o Luna, o Dot segue com o modelo que o EME já usa.
    const fallback = options.fallbackModel
    const modelUnavailable = error instanceof DotEngineError && error.outputTokens === 0 && error.status !== 429
    if (!fallback || fallback === primary || !modelUnavailable) throw error
    model = fallback
    result = await callModel(fallback, history, instructions, call)
  }
  const reference = [options.data ?? "", ...history.map((turn) => turn.text)].join("\n")
  return { text: guardDotReply(reference, result.text.slice(0, 4000)), model, ...(result.outputTokens != null ? { outputTokens: result.outputTokens } : {}) }
}
