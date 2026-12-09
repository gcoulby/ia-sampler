import { Search } from 'lucide-react'

export function HomePage() {
  return (
    <div className="p-4">
      <label className="flex h-11 items-center gap-2 rounded-md bg-card px-3">
        <Search className="size-5 text-muted-foreground" />
        <input type="search" placeholder="Search the Internet Archive" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
      </label>
    </div>
  )
}
