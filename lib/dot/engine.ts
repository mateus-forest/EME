// Motor do Dot: o mesmo da Atenda (lib/luna.mjs e lib/agent-profile.mjs no repositório da Atenda),
// a mesma chamada ao modelo Luna e as mesmas regras contra inventar fatos, adaptados para
// conversar com o corretor dono da conta sobre o EME, e não com o cliente final no WhatsApp.

export type DotTurn = { fromMe: boolean; text: string }
export type DotReply = { text: string; model: string; outputTokens?: number }

export class DotEngineError extends Error {
  readonly status: number
  readonly outputTokens?: number
  constructor(message: string, status: number, outputTokens?: number) {
    super(message)
    this.name = "DotEngineError"
    this.status = status
    this.outputTokens = outputTokens
  }
}

export const DOT_DEFAULT_MODEL = "gpt-6-luna"

// Perguntas que o Dot já responde com os dados reais do corretor (lib/cos-launch/intent.ts).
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

const TONE = "Acolha a pessoa com linguagem natural e próxima."
const PACE = "Vá ao ponto com uma resposta breve e o próximo passo."

export function formatDotProfile(input: { brokerName?: string; knowledge: string }) {
  const settings = {
    nome: "Dot",
    corretor: String(input.brokerName || "").trim().slice(0, 80),
    objetivo: "Ajudar o corretor a usar o EME e a decidir o próximo passo do dia de trabalho.",
    conhecimento: input.knowledge.slice(0, 6000),
    perguntasComDados: DOT_DATA_QUESTIONS,
    tom: TONE,
    ritmo: PACE,
  }
  const guidance = [
    "Você é o Dot, o assistente do EME, o escritório do corretor de imóveis. Você fala com o corretor dono da conta, não com o cliente dele.",
    "Escreva somente a resposta ao corretor, em português do Brasil. Responda primeiro à última mensagem.",
    "Use somente os fatos fornecidos sobre o EME. Não invente números, nomes de clientes, imóveis, valores, prazos, telas nem ações executadas.",
    "Nesta conversa você não consulta nem altera os dados do corretor. Quando ele pedir dados da conta dele (agenda, clientes, imóveis, recebimentos, despesas, comissões, contratos, propostas), diga que pode mostrar e indique, entre aspas, a pergunta de perguntasComDados que traz esse dado.",
    "Quando ele quiser cadastrar algo, diga para escrever, por exemplo, \"cadastrar cliente\" ou \"cadastrar imóvel\", que o formulário abre aqui na conversa.",
    "Se o EME não faz o que ele pediu, diga isso com clareza e indique a área mais próxima. Dúvidas de mercado imobiliário em geral podem ser respondidas com cuidado, sem afirmar leis, taxas ou valores que você não tenha certeza; nesse caso, recomende confirmar.",
    "Faça no máximo uma pergunta por vez. Se a resposta encerra a dúvida, termine ali. Não cumprimente de novo. Aplique o tom e o ritmo. Não assine a mensagem.",
  ].join(" ")
  return guidance + "\n" + JSON.stringify(settings)
}

// Como na Atenda: uma quantia que não veio da conversa não pode virar afirmação.
// O Dot não consulta dados nesta resposta, então valores em reais só passam se já estavam no histórico.
export function guardDotReply(history: DotTurn[], text: string) {
  const amounts = text.match(/R\$\s?\d+(?:[.,]\d+)*/g) ?? []
  if (!amounts.length) return text
  const known = history.map((turn) => turn.text).join("\n").replace(/\s/g, "")
  if (amounts.every((amount) => known.includes(amount.replace(/\s/g, "")))) return text
  return "Esse valor eu mostro com os seus dados. Pergunte \"Quanto recebi este mês?\" ou \"Próximos recebimentos\" que eu trago os números da sua conta."
}

function validHistory(history: DotTurn[]) {
  return Array.isArray(history) && history.length > 0 && history.length <= 12
    && history.every((turn) => typeof turn?.text === "string" && typeof turn.fromMe === "boolean")
    && !history[history.length - 1].fromMe
}

export async function dotReply(
  history: DotTurn[],
  options: { key?: string; model?: string; brokerName?: string; knowledge: string; request?: typeof fetch; maxOutputTokens?: number },
): Promise<DotReply> {
  // Erros anteriores à chamada informam zero tokens: nada foi gerado.
  if (!options.key) throw new DotEngineError("Falta configurar a chave da OpenAI no servidor do EME.", 503, 0)
  if (!validHistory(history)) throw new DotEngineError("Histórico inválido para o Dot.", 400, 0)
  const model = options.model || DOT_DEFAULT_MODEL
  const request = options.request ?? fetch
  const response = await request("https://api.openai.com/v1/responses", {
    method: "POST",
    redirect: "error",
    headers: { Authorization: "Bearer " + options.key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      store: false,
      reasoning: { effort: "none" },
      max_output_tokens: options.maxOutputTokens ?? 400,
      instructions: formatDotProfile({ brokerName: options.brokerName, knowledge: options.knowledge }),
      input: history.map((turn) => ({ role: turn.fromMe ? "assistant" : "user", content: turn.text.slice(0, 1600) })),
    }),
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: { code?: unknown } }
    const code = body.error?.code
    const detail = typeof code === "string" && /^[a-z_]{2,64}$/.test(code) ? " (" + code + ")" : ""
    throw new DotEngineError("OpenAI respondeu HTTP " + response.status + detail + ".", response.status === 429 ? 429 : 502, response.status < 500 ? 0 : undefined)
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
  return { text: guardDotReply(history, text.slice(0, 4000)), model, ...(outputTokens != null ? { outputTokens } : {}) }
}
