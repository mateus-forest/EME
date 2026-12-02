import "server-only"
import { getOpenAIEnv } from "@/lib/env.server"
import { prisma } from "@/lib/prisma"
import { cosLaunchHelpKnowledge } from "@/lib/cos-launch/help"
import { DOT_DATA_QUESTIONS, dotReply, type DotTurn } from "@/lib/dot/engine"
import { buildDotSnapshot, describeResponse } from "@/lib/dot/snapshot"
import type { CosLaunchAction, CosLaunchResponse } from "@/lib/cos-launch/types"

// Últimas trocas da mesma conversa, na ordem em que aconteceram, como a Atenda faz no WhatsApp.
async function loadHistory(brokerId: string, conversationId: string): Promise<DotTurn[]> {
  const rows = await prisma.emeMessage.findMany({
    where: { brokerId, channel: "assessor_eme", metadata: { path: ["conversationId"], equals: conversationId } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { message: true, response: true },
  })
  return rows.reverse().flatMap((row) => [
    { fromMe: false, text: row.message },
    ...(row.response ? [{ fromMe: true, text: row.response }] : []),
  ])
}

export function dotEngineAvailable() {
  return Boolean(getOpenAIEnv().apiKey)
}

// O Dot escreve a resposta com o motor da Atenda, olhando os dados reais da conta.
// `focus` é o resultado da consulta que a pergunta pediu (os cartões continuam aparecendo).
// Devolve null quando o motor não está disponível, para o roteador manter a resposta de sempre.
export async function answerWithDot(input: {
  brokerId: string
  conversationId?: string
  message: string
  brokerName?: string
  focus?: CosLaunchResponse | null
}): Promise<CosLaunchResponse | null> {
  const message = input.message.trim()
  if (!message) return null
  const env = getOpenAIEnv()
  if (!env.apiKey) return null
  try {
    const [previous, snapshot] = await Promise.all([
      input.conversationId ? loadHistory(input.brokerId, input.conversationId).catch(() => []) : Promise.resolve([] as DotTurn[]),
      buildDotSnapshot(input.brokerId),
    ])
    const focus = describeResponse(input.focus)
    const data = focus ? `Resultado da consulta desta pergunta:\n${focus}\n\n${snapshot}` : snapshot
    const history = [...previous, { fromMe: false, text: message }].slice(-11)
    // O histórico precisa começar por uma mensagem do corretor.
    while (history.length > 1 && history[0].fromMe) history.shift()
    const reply = await dotReply(history, {
      key: env.apiKey,
      model: process.env.DOT_MODEL?.trim() || undefined,
      fallbackModel: env.model,
      brokerName: input.brokerName?.split(" ")[0],
      knowledge: cosLaunchHelpKnowledge(),
      data,
    })
    const mentioned: CosLaunchAction[] = DOT_DATA_QUESTIONS
      .filter((question) => reply.text.includes(question))
      .slice(0, 3)
      .map((question) => ({ id: "ask:" + question, label: question }))
    return {
      message: reply.text,
      cards: input.focus?.cards,
      actions: [...(input.focus?.actions ?? []), ...mentioned].slice(0, 6),
    }
  } catch (error) {
    console.error("[dot] motor indisponível", { brokerId: input.brokerId, error: error instanceof Error ? error.message : String(error) })
    return null
  }
}
