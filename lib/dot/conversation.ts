import "server-only"
import { getOpenAIEnv } from "@/lib/env.server"
import { prisma } from "@/lib/prisma"
import { cosLaunchHelpKnowledge } from "@/lib/cos-launch/help"
import { DOT_DATA_QUESTIONS, dotReply, type DotTurn } from "@/lib/dot/engine"
import type { CosLaunchResponse } from "@/lib/cos-launch/types"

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

// Responde com o motor da Atenda o que o roteador de intenções não reconheceu.
// Devolve null quando o motor não está disponível, para o roteador manter a resposta de sempre.
export async function answerWithDot(input: { brokerId: string; conversationId?: string; message: string; brokerName?: string }): Promise<CosLaunchResponse | null> {
  const message = input.message.trim()
  if (!message) return null
  const { apiKey } = getOpenAIEnv()
  if (!apiKey) return null
  try {
    const previous = input.conversationId ? await loadHistory(input.brokerId, input.conversationId).catch(() => []) : []
    const history = [...previous, { fromMe: false, text: message }].slice(-11)
    // O histórico precisa começar por uma mensagem do corretor.
    while (history.length > 1 && history[0].fromMe) history.shift()
    const reply = await dotReply(history, {
      key: apiKey,
      model: process.env.DOT_MODEL?.trim() || undefined,
      brokerName: input.brokerName?.split(" ")[0],
      knowledge: cosLaunchHelpKnowledge(),
    })
    const mentioned = DOT_DATA_QUESTIONS.filter((question) => reply.text.includes(question)).slice(0, 3)
    return {
      message: reply.text,
      actions: mentioned.map((question) => ({ id: "ask:" + question, label: question })),
    }
  } catch (error) {
    console.error("[dot] motor indisponível", { brokerId: input.brokerId, error: error instanceof Error ? error.message : String(error) })
    return null
  }
}
