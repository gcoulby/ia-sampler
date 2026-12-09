import { itemPageUrl } from '@/api/ia'
import { saveFile } from '@/lib/save'
import { today, toCsv, toJson, type SampleEntry } from './samples'

/** Hands the log over as a CSV or JSON file. */
export async function exportSamples(entries: readonly SampleEntry[], format: 'csv' | 'json'): Promise<void> {
  const body = format === 'csv' ? toCsv(entries, itemPageUrl) : toJson(entries, itemPageUrl)
  const type = format === 'csv' ? 'text/csv' : 'application/json'
  await saveFile(new File([body], `rummage-sample-log-${today()}.${format}`, { type }), 'Rummage sample log')
}
