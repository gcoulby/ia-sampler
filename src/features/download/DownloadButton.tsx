import { Download } from 'lucide-react'
import { useState } from 'react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { displayName } from '@/features/player/names'
import { DownloadSheet } from './DownloadSheet'

/** Offers the original of the playing file, with format and size shown before anything downloads. */
export function DownloadButton() {
  const { track, fileIndex } = usePlayer()
  const [open, setOpen] = useState(false)
  const file = hasFiles(track) ? track.files[fileIndex]?.name : undefined
  if (!track || file === undefined) return null

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium hover:bg-muted">
        <Download className="size-4" />
        Download
      </button>
      {open && <DownloadSheet key={`${track.identifier}/${file}`} identifier={track.identifier} file={file} kind={track.kind} subject={`${track.title} · ${displayName(file)}`} rights={hasFiles(track) ? track.rights : undefined} onClose={() => setOpen(false)} />}
    </>
  )
}
