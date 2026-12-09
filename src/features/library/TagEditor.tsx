import { X } from 'lucide-react'
import { useState } from 'react'
import { MAX_TAG_LENGTH, parseTagInput } from './saved'

/** Tag chips plus a text box: Enter or a comma adds, Backspace on an empty box removes the last tag. */
export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('')
  const commit = (value: string) => {
    const added = parseTagInput(value)
    if (added.length) onChange([...tags, ...added])
    setText('')
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-background p-1.5">
      {tags.map((t) => (
        <span key={t} className="flex h-7 items-center gap-1 rounded-full bg-muted pr-1 pl-3 text-sm">
          {t}
          <button type="button" aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))} className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        value={text}
        aria-label="Add tag"
        placeholder={tags.length ? 'Add tag' : 'Tags, such as drums, breaks'}
        maxLength={MAX_TAG_LENGTH * 4}
        enterKeyHint="done"
        onChange={(e) => {
          const v = e.target.value
          if (v.includes(',')) commit(v)
          else setText(v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(text)
          if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1))
        }}
        onBlur={() => text && commit(text)}
        className="h-7 min-w-32 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
    </div>
  )
}
