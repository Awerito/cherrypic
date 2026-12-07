import { useParams } from 'react-router'
import { Gallery } from '@/components/Gallery'

/** Page behind a share link. */
export function Share() {
  const { token } = useParams() as { token: string }
  return (
    <Gallery
      source={`/s/${token}`}
      fallback={
        <h1 className="text-3xl">This link has expired or does not exist</h1>
      }
    />
  )
}
