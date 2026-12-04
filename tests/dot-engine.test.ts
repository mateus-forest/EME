// Rodar com: node --conditions=react-server --test tests/dot-engine.test.ts
import assert from "node:assert/strict"
import test from "node:test"

import { DotEngineError, dotReply, formatDotProfile, guardDotReply } from "../lib/dot/engine.ts"

function fakeOpenAI(reply: unknown, status = 200) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
  const request = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) })
    return new Response(JSON.stringify(reply), { status })
  }) as unknown as typeof fetch
  return { request, calls }
}

const completed = (text: string) => ({ status: "completed", usage: { output_tokens: 12 }, output: [{ type: "message", content: [{ type: "output_text", text }] }] })

test("chama o modelo Luna com o histórico e as regras do Dot", async () => {
  const { request, calls } = fakeOpenAI(completed("Para ver sua agenda, pergunte \"Minha agenda de hoje\"."))
  const reply = await dotReply([{ fromMe: false, text: "como vejo minhas visitas?" }], { key: "k", knowledge: "Agenda organiza visitas.", request })
  assert.equal(reply.model, "gpt-6-luna")
  assert.equal(reply.outputTokens, 12)
  assert.match(reply.text, /Minha agenda de hoje/)
  assert.equal(calls[0].url, "https://api.openai.com/v1/responses")
  assert.equal(calls[0].body.model, "gpt-6-luna")
  assert.equal(calls[0].body.store, false)
  assert.deepEqual(calls[0].body.input, [{ role: "user", content: "como vejo minhas visitas?" }])
  assert.match(String(calls[0].body.instructions), /Você é o Dot/)
})

test("sem chave, não chama nada e informa zero tokens", async () => {
  const { request, calls } = fakeOpenAI(completed("x"))
  await assert.rejects(dotReply([{ fromMe: false, text: "oi" }], { knowledge: "", request }), (error: DotEngineError) => error.status === 503 && error.outputTokens === 0)
  assert.equal(calls.length, 0)
})

test("recusa histórico que termina com a fala do Dot", async () => {
  const { request } = fakeOpenAI(completed("x"))
  await assert.rejects(dotReply([{ fromMe: true, text: "oi" }], { key: "k", knowledge: "", request }), (error: DotEngineError) => error.status === 400)
})

test("erro da OpenAI vira falha controlada", async () => {
  const { request } = fakeOpenAI({ error: { code: "model_not_found" } }, 404)
  await assert.rejects(dotReply([{ fromMe: false, text: "oi" }], { key: "k", knowledge: "", request }), (error: DotEngineError) => error.status === 502 && /model_not_found/.test(error.message))
})

test("valor em reais que não veio dos dados nem da conversa não passa", () => {
  assert.match(guardDotReply("quanto eu ganhei?", "Você recebeu R$ 18.400 este mês."), /Quanto recebi este mês/)
  assert.equal(guardDotReply("Entradas no mês: R$ 18.400,00", "Foram R$ 18.400,00."), "Foram R$ 18.400,00.")
  assert.equal(guardDotReply("", "Pergunte \"Quanto recebi este mês?\"."), "Pergunte \"Quanto recebi este mês?\".")
})

test("se a chave não alcança o Luna, responde com o modelo reserva", async () => {
  const models: string[] = []
  const request = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    models.push(body.model)
    if (body.model === "gpt-6-luna") return new Response(JSON.stringify({ error: { code: "model_not_found" } }), { status: 404 })
    assert.equal(body.reasoning, undefined)
    return new Response(JSON.stringify(completed("Você tem duas visitas hoje.")), { status: 200 })
  }) as unknown as typeof fetch
  const reply = await dotReply([{ fromMe: false, text: "o que tenho hoje?" }], { key: "k", knowledge: "", fallbackModel: "gpt-5-mini", request })
  assert.deepEqual(models, ["gpt-6-luna", "gpt-5-mini"])
  assert.equal(reply.model, "gpt-5-mini")
})

test("os dados da conta vão nas instruções", async () => {
  const { request, calls } = fakeOpenAI(completed("Sua visita com Clara é às 11h."))
  await dotReply([{ fromMe: false, text: "o que tenho hoje?" }], { key: "k", knowledge: "", data: "Agenda: Visita Clara 11h", request })
  assert.match(String(calls[0].body.instructions), /Visita Clara 11h/)
})

test("o perfil leva o primeiro nome do corretor e as perguntas com dados", () => {
  const instructions = formatDotProfile({ brokerName: "Ana", knowledge: "Clientes reúne os contatos." })
  assert.match(instructions, /"corretor":"Ana"/)
  assert.match(instructions, /Quanto vale minha carteira\?/)
  assert.match(instructions, /colega de escritório/)
})
