import { Download, Ellipsis, Repeat, Search } from 'lucide-react'
import { useState } from 'react'
import { usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { Chip } from '@/components/Chip'
import { displayName } from '@/features/player/names'
import { formatTimeMs } from '@/lib/time'
import { cn } from '@/lib/utils'
import { exportSamples } from './export'
import { SampleForm } from './SampleForm'
import { CLEARANCE_LABELS, CLEARANCES, filterSamples, stubFromSample, type Clearance, type SampleEntry } from './samples'
import { removeSample, updateSample, useSamples } from './useSamples'

const clearanceTone: Record<Clearance, string> = {
  unknown: 'bg-muted text-muted-foreground',
  uncleared: 'bg-destructive/15 text-destructive',
  cleared: 'bg-emerald-500/15 text-emerald-400',
  'public-domain': 'bg-sky-500/15 text-sky-400',
}

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Row({ entry, onPlay, onEdit }: { entry: SampleEntry; onPlay: () => void; onEdit: () => void }) {
  const fileName = entry.file ? displayName(entry.file) : null
  return (
    <li className="flex items-start pr-2">
      <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-start gap-3 py-2.5 pl-4 text-left active:bg-card">
        <Artwork src={entry.thumbnailUrl} className="mt-0.5 size-12" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 text-[15px]">{entry.title}</span>
          {fileName && fileName !== entry.title && <span className="block truncate text-[13px] text-muted-foreground">{fileName}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{formatDate(entry.date)}</span>
            <span className={cn('rounded px-1.5 py-0.5 font-medium', clearanceTone[entry.clearance])}>{CLEARANCE_LABELS[entry.clearance]}</span>
            {entry.loop && (
              <span className="flex items-center gap-1 text-primary tabular-nums">
                <Repeat className="size-3" />
                {formatTimeMs(entry.loop.start)} – {formatTimeMs(entry.loop.end)}
              </span>
            )}
          </span>
          {entry.note && <span className="mt-1 line-clamp-2 text-[13px] whitespace-pre-line">{entry.note}</span>}
        </span>
      </button>
      <button type="button" onClick={onEdit} aria-label={`Edit sample from ${entry.title}`} className="mt-2 flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
        <Ellipsis className="size-5" />
      </button>
    </li>
  )
}

export function SampledList() {
  const { entries, loaded, error } = useSamples()
  const player = usePlayer()
  const [text, setText] = useState('')
  const [clearance, setClearance] = useState<Clearance | null>(null)
  const [editing, setEditing] = useState<SampleEntry | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const shown = filterSamples(entries, text, clearance)

  const runExport = (format: 'csv' | 'json') => {
    setExportError(null)
    exportSamples(shown, format).catch(() => setExportError('Export failed. Try the other format, or another browser.'))
  }

  return (
    <div>
      <div className="px-4">
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        {entries.length > 0 && (
          <label className="mt-3 flex h-10 items-center gap-2 rounded-md bg-card px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Filter samples and notes"
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
            />
          </label>
        )}
      </div>

      {entries.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          <Chip on={!clearance} onClick={() => setClearance(null)}>
            All
          </Chip>
          {CLEARANCES.map((c) => (
            <Chip key={c} on={clearance === c} onClick={() => setClearance(clearance === c ? null : c)}>
              {CLEARANCE_LABELS[c]}
            </Chip>
          ))}
        </div>
      )}

      {loaded && entries.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1">
          <p className="text-xs text-muted-foreground">{shown.length === entries.length ? `${entries.length} logged` : `${shown.length} of ${entries.length}`}</p>
          <div className="flex gap-1">
            {(['csv', 'json'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => runExport(f)}
                disabled={!shown.length}
                aria-label={`Export ${shown.length === entries.length ? 'all' : 'shown'} samples as ${f.toUpperCase()}`}
                className="flex h-8 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-40"
              >
                <Download className="size-3.5" />
                {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}
      {exportError && <p className="px-4 text-sm text-destructive">{exportError}</p>}
      {loaded && entries.length === 0 && <p className="px-4 pt-3 text-sm text-muted-foreground">Nothing logged yet. Use Log sample in the full player.</p>}
      {loaded && entries.length > 0 && shown.length === 0 && <p className="px-4 pt-3 text-sm text-muted-foreground">No matches.</p>}

      <ul>
        {shown.map((entry, i) => (
          <Row key={entry.id} entry={entry} onPlay={() => player.open(shown.map(stubFromSample), i)} onEdit={() => setEditing(entry)} />
        ))}
      </ul>

      {editing && (
        <SampleForm
          heading="Edit sample"
          subject={[editing.title, editing.file && displayName(editing.file)].filter(Boolean).join(' · ')}
          initial={editing}
          onSave={(draft) => {
            updateSample(editing.id, draft)
            setEditing(null)
          }}
          onDelete={() => {
            removeSample(editing.id)
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
