import { itemPageUrl } from '@/api/ia'
import { today, toCsv, toJson, type SampleEntry } from './samples'

/**
 * Hands the log over as a file: the share sheet on phones (Save to Files, AirDrop), a download elsewhere.
 * iOS home-screen apps handle download links poorly, hence the share sheet.
 */
export async function exportSamples(entries: readonly SampleEntry[], format: 'csv' | 'json'): Promise<void> {
  const body = format === 'csv' ? toCsv(entries, itemPageUrl) : toJson(entries, itemPageUrl)
  const type = format === 'csv' ? 'text/csv' : 'application/json'
  const name = `crate-sample-log-${today()}.${format}`
  const file = new File([body], name, { type })

  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Crate sample log' })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return // the user closed the sheet
      // Otherwise fall through to a plain download.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
