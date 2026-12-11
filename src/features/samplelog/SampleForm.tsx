import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Sheet } from '@/components/Sheet'
import { formatTimeMs } from '@/lib/time'
import { cn } from '@/lib/utils'
import { CLEARANCE_LABELS, CLEARANCES, today, type SampleDraft } from './samples'

interface Props {
  heading: string
  /** Record and file, so it is clear what is being logged. */
  subject: string
  /** Existing entry to edit, if any. */
  initial?: SampleDraft
  /** The player's loop, offered when logging a new sample. */
  loop?: { start: number; end: number }
  /** A Creative Commons licence, shown beside clearance; public domain starts there. */
  rights?: { licence: string; publicDomain: boolean }
  onSave: (draft: SampleDraft) => void
  onDelete?: () => void
  onClose: () => void
}

export function SampleForm({ heading, subject, initial, loop, rights, onSave, onDelete, onClose }: Props) {
  const offeredLoop = initial ? initial.loop : loop
  const [date, setDate] = useState(initial?.date ?? today())
  const [note, setNote] = useState(initial?.note ?? '')
  const [clearance, setClearance] = useState(initial?.clearance ?? (rights?.publicDomain ? 'public-domain' : 'unknown'))
  const [withLoop, setWithLoop] = useState(!!offeredLoop)

  return (
    <Sheet title={heading} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave({ date, note, clearance, loop: withLoop ? offeredLoop : undefined })
        }}
        className="space-y-4"
      >
        <p className="line-clamp-2 text-sm text-muted-foreground">{subject}</p>

        <label className="block">
          <span className="text-sm font-medium">Date sampled</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 h-11 w-full rounded-md bg-background px-3 text-base outline-none focus:ring-2 focus:ring-primary" />
        </label>

        <label className="block">
          <span className="text-sm font-medium">Note</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="MPC pad, project, section used"
            className="mt-1 w-full resize-y rounded-md bg-background px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary"
          />
        </label>

        {offeredLoop && (
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={withLoop} onChange={(e) => setWithLoop(e.target.checked)} className="size-5 accent-primary" />
            <span className="text-sm">
              Include loop <span className="text-primary tabular-nums">{formatTimeMs(offeredLoop.start)} – {formatTimeMs(offeredLoop.end)}</span>
            </span>
          </label>
        )}

        <fieldset>
          <legend className="text-sm font-medium">Clearance</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {CLEARANCES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={clearance === c}
                onClick={() => setClearance(c)}
                className={cn('h-10 rounded-md text-sm', clearance === c ? 'bg-foreground text-background' : 'bg-background text-foreground')}
              >
                {CLEARANCE_LABELS[c]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {rights && <>Licence: {rights.licence}. </>}For your own tracking, not legal advice.
          </p>
        </fieldset>

        <div className="flex items-center gap-2 pt-1">
          {onDelete && (
            <button type="button" onClick={onDelete} className="flex h-11 items-center gap-1.5 rounded-full px-4 text-sm text-destructive hover:bg-destructive/10">
              <Trash2 className="size-4" />
              Delete
            </button>
          )}
          <button type="button" onClick={onClose} className="ml-auto h-11 rounded-full px-5 text-sm font-medium text-muted-foreground hover:text-foreground">
            Cancel
          </button>
          <button type="submit" className="h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  )
}
