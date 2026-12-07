import { useState } from 'react'
import { Button } from '@/components/ui/button'

/** Small button that copies a URL to the clipboard and says so once it did. */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }

  return (
    <Button type="button" variant="neutral" size="xs" onClick={handleCopy}>
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  )
}
