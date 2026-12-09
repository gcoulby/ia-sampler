import { collections } from '@/api/collections'
import type { CrateSpec } from './seed'

const collectionLabel = (id: string) => collections.find((c) => c.id === id)?.label ?? id

/** "The Vinyl Box, 78 RPM · 1970s" */
export const describe = (spec: CrateSpec) => [spec.collections.map(collectionLabel).join(', '), spec.decade ? `${spec.decade}s` : null].filter(Boolean).join(' · ')

export const digDate = (ms: number) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
