import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Sheet } from '@/components/Sheet'
import { mergeCrates, useCrates } from '@/features/crate/useCrates'
import { mergeSaved, useLibrary } from '@/features/library/useLibrary'
import { today } from '@/features/samplelog/samples'
import { mergeSamples, useSamples } from '@/features/samplelog/useSamples'
import { saveFile } from '@/lib/save'
import { makeBackup, parseBackup } from './backup'

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

/** Export the whole library to one file, or merge one back in (on this device or another). */
export function BackupSheet({ onClose }: { onClose: () => void }) {
  const { items: saved } = useLibrary()
  const { entries: samples } = useSamples()
  const { crates } = useCrates()
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const exportAll = () => {
    const body = makeBackup({ saved, samples, crates })
    void saveFile(new File([body], `dig-backup-${today()}.json`, { type: 'application/json' }), 'Dig backup')
  }

  const importFile = async (file: File) => {
    setBusy(true)
    setMessage(null)
    try {
      const parsed = parseBackup(await file.text())
      if ('error' in parsed) return setMessage({ text: parsed.error, error: true })
      const [s, l, c] = await Promise.all([mergeSaved(parsed.saved), mergeSamples(parsed.samples), mergeCrates(parsed.crates)])
      const added = [plural(s, 'save'), plural(l, 'sample log entry', 'sample log entries'), plural(c, 'crate')].join(', ')
      const skipped = parsed.dropped ? ` ${plural(parsed.dropped, 'damaged record')} skipped.` : ''
      setMessage({ text: s + l + c ? `Added ${added}.${skipped}` : `Nothing new: everything in that backup is already here.${skipped}` })
    } catch {
      setMessage({ text: 'Could not read that file.', error: true })
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <Sheet title="Backup" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Your library lives in this browser only. Export it to keep a copy or move it to another device, then import it there. Importing adds to what is here and never deletes anything.
      </p>
      <p className="mt-3 text-sm">
        {plural(saved.length, 'save')}, {plural(samples.length, 'sample log entry', 'sample log entries')}, {plural(crates.length, 'crate')}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={exportAll} className="flex h-11 shrink-0 items-center sm:flex-1 justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground">
          <Download className="size-5" />
          Export
        </button>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex h-11 shrink-0 items-center sm:flex-1 justify-center gap-2 rounded-full bg-background font-semibold disabled:opacity-60"
        >
          <Upload className="size-5" />
          {busy ? 'Importing…' : 'Import'}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importFile(f)
          }}
        />
      </div>
      {message && (
        <p role="status" className={message.error ? 'mt-3 text-sm text-destructive' : 'mt-3 text-sm'}>
          {message.text}
        </p>
      )}
    </Sheet>
  )
}
