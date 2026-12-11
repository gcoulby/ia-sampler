import { Download, ExternalLink, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatBytes, type DownloadOption, type MediaKind } from '@/api/ia'
import type { TrackRights } from '@/audio/player-context'
import { downloadChoices, fetchUrlBody, type DownloadChoice } from '@/api/sources'
import { Sheet } from '@/components/Sheet'
import { displayName } from '@/features/player/names'
import { isTouch, saveFile } from '@/lib/save'
import { cn } from '@/lib/utils'

/** Above this a phone may run out of memory holding the file, so offer the browser instead. */
const TOUCH_LIMIT = 400_000_000

type Job =
  | { phase: 'fetching'; name: string; loaded: number; total?: number }
  | { phase: 'ready'; name: string; file: File }
  | { phase: 'saved'; name: string }
  | { phase: 'error'; name: string; message: string }

interface SaveFilePicker {
  (options: { suggestedName: string }): Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>
}
const picker = (): SaveFilePicker | undefined => (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker

/** IA's format names, as producers know them. */
const FORMAT_LABELS: Record<string, string> = { WAVE: 'WAV', Flac: 'FLAC', '24bit Flac': '24-bit FLAC', 'VBR MP3': 'MP3 (VBR)', AIFF: 'AIFF', 'Apple Lossless Audio': 'ALAC' }
const formatLabel = (o: DownloadOption) => FORMAT_LABELS[o.format] ?? (o.format || o.name.split('.').pop()?.toUpperCase() || 'File')

const baseName = (name: string) => name.split('/').pop() ?? name
const isAbort = (err: unknown) => err instanceof DOMException && err.name === 'AbortError'

export function DownloadSheet({
  identifier,
  file,
  kind,
  subject,
  rights,
  onClose,
}: {
  identifier: string
  file: string
  kind: MediaKind
  subject: string
  rights?: TrackRights
  onClose: () => void
}) {
  const [options, setOptions] = useState<DownloadChoice[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [job, setJob] = useState<Job | null>(null)
  const abort = useRef<AbortController | null>(null)
  const touch = isTouch()

  useEffect(() => {
    let live = true
    downloadChoices(identifier, file, kind)
      .then((choices) => live && setOptions(choices))
      .catch((err: unknown) => live && setLoadError(err instanceof Error ? err.message : 'Could not load the file list.'))
    return () => {
      live = false
    }
  }, [identifier, file, kind])

  // Closing the sheet cancels a download in progress.
  useEffect(() => () => abort.current?.abort(), [])

  async function start(o: DownloadChoice) {
    abort.current?.abort()
    const ctrl = new AbortController()
    abort.current = ctrl
    const name = baseName(o.name)
    const progress = ({ loaded, total }: { loaded: number; total?: number }) => setJob({ phase: 'fetching', name: o.name, loaded, total })
    try {
      // Desktop Chrome can stream straight to disk, which matters for multi-GB originals.
      // The picker must open before any await, while the click still counts as a gesture.
      const pick = touch ? undefined : picker()
      if (pick) {
        let handle
        try {
          handle = await pick({ suggestedName: name })
        } catch (err) {
          if (isAbort(err)) return
          throw err
        }
        setJob({ phase: 'fetching', name: o.name, loaded: 0, total: o.size })
        const res = await fetchUrlBody(o.url, progress, ctrl.signal, o.size)
        await res.body!.pipeTo(await handle.createWritable(), { signal: ctrl.signal })
        setJob({ phase: 'saved', name: o.name })
        return
      }
      setJob({ phase: 'fetching', name: o.name, loaded: 0, total: o.size })
      const res = await fetchUrlBody(o.url, progress, ctrl.signal, o.size)
      const blob = await res.blob()
      const f = new File([blob], name, { type: blob.type || 'application/octet-stream' })
      if (touch) {
        // The share sheet needs a fresh tap, so wait for one.
        setJob({ phase: 'ready', name: o.name, file: f })
      } else {
        await saveFile(f, name)
        setJob({ phase: 'saved', name: o.name })
      }
    } catch (err) {
      if (ctrl.signal.aborted) {
        setJob(null)
        return
      }
      setJob({ phase: 'error', name: o.name, message: err instanceof Error ? err.message : 'Download failed.' })
    }
  }

  function cancel() {
    abort.current?.abort()
    setJob(null)
  }

  const busy = job?.phase === 'fetching'

  return (
    <Sheet title="Download" onClose={onClose}>
      <p className="mb-4 truncate text-sm text-muted-foreground">{subject}</p>
      {loadError && <p className="text-sm text-destructive">{loadError}</p>}
      {!options && !loadError && (
        <div className="space-y-2" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}
      {options && options.length === 0 && <p className="text-sm text-muted-foreground">No downloadable files found for this track.</p>}
      {options && options.length > 0 && (
        <ul className="space-y-2">
          {options.map((o) => {
            const mine = job?.name === o.name ? job : null
            const tooBig = touch && (o.size ?? 0) > TOUCH_LIMIT
            return (
              <li key={o.name} className="rounded-lg bg-muted/50 p-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium">{formatLabel(o)}</span>
                      {o.isOriginal && <span className="rounded-full bg-primary/15 px-2 text-xs leading-5 text-primary">Original</span>}
                      {!o.isOriginal && o.lossless && <span className="rounded-full bg-muted px-2 text-xs leading-5 text-muted-foreground">Lossless</span>}
                    </div>
                    <div className="truncate text-sm text-muted-foreground">
                      {o.size !== undefined && <><span className="tabular-nums">{formatBytes(o.size)}</span> · </>}{displayName(o.name)}
                    </div>
                  </div>
                  <a
                    href={o.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${formatLabel(o)} in the browser`}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                  <button
                    type="button"
                    disabled={busy || tooBig}
                    onClick={() => void start(o)}
                    aria-label={`Download ${formatLabel(o)}, ${formatBytes(o.size)}`}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-40"
                  >
                    {mine?.phase === 'fetching' ? <LoaderCircle className="size-5 animate-spin" /> : <Download className="size-5" />}
                  </button>
                </div>

                {tooBig && <p className="mt-2 text-xs text-muted-foreground">Too large to save inside the app on a phone. Open it in the browser instead.</p>}

                {mine?.phase === 'fetching' && (
                  <div className="mt-3">
                    <div className="h-1 overflow-hidden rounded-full bg-background" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={mine.total ? Math.round((mine.loaded / mine.total) * 100) : undefined}>
                      <div className={cn('h-full bg-primary', !mine.total && 'animate-pulse')} style={{ width: mine.total ? `${Math.min(100, (mine.loaded / mine.total) * 100)}%` : '100%' }} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>
                        {formatBytes(mine.loaded)}
                        {mine.total ? ` of ${formatBytes(mine.total)}` : ''}
                      </span>
                      <button type="button" onClick={cancel} className="h-8 px-2 text-foreground hover:underline">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {mine?.phase === 'ready' && (
                  <button type="button" onClick={() => void saveFile(mine.file, mine.file.name).then(() => setJob({ phase: 'saved', name: o.name }))} className="mt-3 h-10 w-full rounded-full bg-primary text-sm font-medium text-primary-foreground">
                    Save file
                  </button>
                )}
                {mine?.phase === 'saved' && <p className="mt-2 text-sm text-primary">Saved</p>}
                {mine?.phase === 'error' && <p className="mt-2 text-sm text-destructive">{mine.message} Try opening it in the browser.</p>}
              </li>
            )
          })}
        </ul>
      )}
      {options && options.length > 0 && !options.some((o) => o.isOriginal) && rights?.pageUrl && (
        <p className="mt-3 text-sm text-muted-foreground">
          This is a preview. The original file is on{' '}
          <a href={rights.pageUrl} target="_blank" rel="noopener noreferrer" className="text-foreground underline underline-offset-2">
            {rights.sourceLabel}
          </a>{' '}
          (you may need to sign in there).
        </p>
      )}
      {rights && <p className="mt-3 text-xs text-muted-foreground">Licence: {rights.licence}.</p>}
      {busy && <p className="mt-3 text-xs text-muted-foreground">Closing this cancels the download.</p>}
    </Sheet>
  )
}
