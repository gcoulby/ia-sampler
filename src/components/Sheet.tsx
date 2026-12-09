import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

/**
 * Modal built on <dialog>, which brings focus trapping, Escape and the top layer for free.
 * A bottom sheet on phones, a centred panel on wider screens. Render it only while open.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // A click on the backdrop lands on the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-card p-0 text-foreground backdrop:bg-black/60 md:m-auto md:max-w-lg md:rounded-2xl"
    >
      <div className="px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-10 items-center justify-center text-muted-foreground hover:text-foreground">
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
