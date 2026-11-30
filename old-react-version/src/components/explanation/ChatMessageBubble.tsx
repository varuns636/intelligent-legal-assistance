import { FileSearch, Scale } from 'lucide-react'
import type { ChatMessage } from '../../types'
import { cn } from '../../utils/format'

// One message in the chat. User messages are on the right; answers are on the left with their sources.
export function ChatMessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex gap-3', isUser && 'justify-end')}>
      {!isUser && (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-white" aria-hidden>
          <Scale className="size-4" />
        </span>
      )}

      <div className="max-w-[85%] sm:max-w-[75%]">
        <div
          className={cn(
            'rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line', // pre-line keeps line breaks
            isUser ? 'rounded-tr-md bg-accent text-white' : 'rounded-tl-md border border-line bg-surface text-ink-soft',
          )}
        >
          {message.text}
        </div>

        {/* Sources: where in the document this answer came from */}
        {message.sources.length > 0 && (
          <div className="mt-2 rounded-xl border border-line bg-subtle px-3 py-2">
            <p className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
              <FileSearch className="size-3.5" aria-hidden /> Sources
            </p>
            <ul className="mt-1 space-y-0.5">
              {message.sources.map((source) => (
                <li key={source.page + source.section} className="text-xs text-ink-muted">
                  {source.documentName} — page {source.page}, {source.section}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
