import { Gallery } from '@/components/Gallery'

/** Public front page: the folder the admin put on home, if there is one. */
export function Home() {
  return (
    <Gallery
      source="/home"
      fallback={<h1 className="text-3xl">cherrypic</h1>}
    />
  )
}
