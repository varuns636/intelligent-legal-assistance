import { Loader2, SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChatMessageBubble } from '../components/explanation/ChatMessageBubble'
import { Button, LinkButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Select } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { useAppData } from '../context/AppDataContext'
import { SUGGESTED_QUESTIONS } from '../data/mockExplanations'
import { buildQuestionMessage, getExplanation } from '../services/explanationService'
import type { ChatMessage } from '../types'

/*
 * MODULE 2: AI EXPLANATION (demonstration)
 *
 * 1. The user chooses one of their uploaded documents.
 * 2. They type a question (or tap a suggested one).
 * 3. getExplanation() waits a moment and returns a PRE-WRITTEN answer with its sources.
 *    No AI model is used yet — that comes with the backend (Gemma via Ollama).
 */
export function AIExplanationPage() {
  const { documents } = useAppData()
  const [documentId, setDocumentId] = useState(documents[0]?.id ?? '')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [isWaiting, setIsWaiting] = useState(false) // true while waiting for an answer
  const messagesBoxRef = useRef<HTMLDivElement>(null)

  const selectedDocument = documents.find((doc) => doc.id === documentId)

  // Whenever a message is added, scroll the chat box to the bottom.
  useEffect(() => {
    const box = messagesBoxRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [messages, isWaiting])

  async function askQuestion(text: string) {
    const trimmed = text.trim()
    if (trimmed === '' || isWaiting || !selectedDocument) return

    setQuestion('')
    // Add the user's question. We use the "updater" form setMessages((old) => ...) so we
    // always add to the latest list, even after the await below.
    setMessages((oldMessages) => [...oldMessages, buildQuestionMessage(trimmed)])
    setIsWaiting(true)

    const answer = await getExplanation(trimmed, selectedDocument)
    setMessages((oldMessages) => [...oldMessages, answer])
    setIsWaiting(false)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    askQuestion(question)
  }

  // A different document means a new conversation.
  function changeDocument(newDocumentId: string) {
    setDocumentId(newDocumentId)
    setMessages([])
  }

  if (documents.length === 0) {
    return (
      <>
        <PageHeader title="AI Explanation" />
        <Card className="p-6 text-sm text-ink-muted">
          Please upload a document first.
          <LinkButton to="/documents" size="sm" className="ml-3">
            Go to Document Upload
          </LinkButton>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title="AI Explanation" description="Ask questions about your uploaded documents and get answers in simple language." />

      <Notice tone="warning" title="Demonstration" className="mb-6">
        Answers are pre-written sample responses, not a live AI model. The real AI explanation will work once the backend is
        connected. This is general information, not legal advice.
      </Notice>

      <Card className="flex h-[calc(100dvh-20rem)] min-h-[28rem] flex-col overflow-hidden">
        {/* Choose a document */}
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center">
          <label htmlFor="chat-document" className="shrink-0 text-sm font-medium text-ink">
            Document
          </label>
          <Select id="chat-document" value={documentId} onChange={(e) => changeDocument(e.target.value)} className="sm:max-w-md">
            {documents.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} ({doc.category})
              </option>
            ))}
          </Select>
        </div>

        {/* Messages */}
        <div ref={messagesBoxRef} className="scrollbar-thin flex-1 space-y-5 overflow-y-auto bg-canvas/60 p-4 sm:p-6">
          {messages.length === 0 && (
            <div>
              <p className="text-sm text-ink-muted">Try one of these questions:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => askQuestion(suggestion)}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-soft hover:border-accent-line hover:text-accent-strong"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => (
            <ChatMessageBubble key={message.id} message={message} />
          ))}

          {isWaiting && (
            <p className="flex items-center gap-2 text-sm text-ink-muted" aria-live="polite">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Preparing an explanation…
            </p>
          )}
        </div>

        {/* Question box */}
        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-line p-3 sm:p-4">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about this document…"
            aria-label="Your question"
            maxLength={500}
            className="h-10 flex-1 rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
          />
          <Button type="submit" disabled={question.trim() === '' || isWaiting} icon={<SendHorizontal className="size-4" />}>
            Ask
          </Button>
        </form>
      </Card>
    </>
  )
}
