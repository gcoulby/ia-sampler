/** True on phones and tablets, where files go through the share sheet. */
export const isTouch = (): boolean => matchMedia('(pointer: coarse)').matches

/**
 * Hands a file to the user: the share sheet on touch devices (Save to Files, AirDrop), a download
 * elsewhere. iOS home-screen apps handle download links poorly, hence the share sheet. The share
 * sheet needs a recent tap, so call this straight from a click handler.
 */
export async function saveFile(file: File, title: string): Promise<void> {
  if (isTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return // the user closed the sheet
      // Otherwise fall through to a plain download.
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
