import { getSampleAnswer } from '../data/mockExplanations'
import type { ChatMessage, UploadedDocument } from '../types'
import { createId } from '../utils/format'
import { delay } from './delay'

/**
 * SIMULATED AI explanation. No AI model is called.
 * It waits about one second, then returns a pre-written answer with its sources.
 * Later: the Python backend will search the document with ChromaDB and ask Gemma (via Ollama).
 */
export async function getExplanation(question: string, document: UploadedDocument): Promise<ChatMessage> {
  await delay(1000)
  const answer = getSampleAnswer(question, document)
  return {
    id: createId('msg'),
    role: 'assistant',
    text: answer.text,
    sources: answer.sources,
  }
}

// Wraps the user's typed question in a ChatMessage object.
export function buildQuestionMessage(question: string): ChatMessage {
  return {
    id: createId('msg'),
    role: 'user',
    text: question,
    sources: [],
  }
}
