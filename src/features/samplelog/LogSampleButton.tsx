import { NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { displayName } from '@/features/player/names'
import { SampleForm } from './SampleForm'
import { addSample, useSamples } from './useSamples'

/** Logs the playing file as sampled, offering the current loop. */
export function LogSampleButton() {
  const { track, fileIndex, loop } = usePlayer()
  const { entries } = useSamples()
  const [open, setOpen] = useState(false)
  const file = hasFiles(track) ? track.files[fileIndex]?.name : undefined
  if (!track || file === undefined) return null
  const count = entries.filter((e) => e.identifier === track.identifier && e.file === file).length
  const currentLoop = loop.a !== null && loop.b !== null ? { start: loop.a, end: loop.b } : undefined

  return (
    <>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium hover:bg-muted">
          <NotebookPen className="size-4" />
          Log sample
        </button>
        {count > 0 && <span className="text-sm text-primary">Sampled {count === 1 ? 'once' : `${count} times`}</span>}
      </div>
      {open && (
        <SampleForm
          heading="Log sample"
          subject={`${track.title} · ${displayName(file)}`}
          loop={currentLoop}
          rights={hasFiles(track) ? track.rights : undefined}
          onSave={(draft) => {
            addSample(track, file, draft)
            setOpen(false)
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
