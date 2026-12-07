import type { ChangeEvent, ReactNode } from 'react'

interface DropzoneProps {
  /** pick a whole folder instead of loose files */
  directory?: boolean
  disabled?: boolean
  /** receives the images that were dropped or chosen */
  onImages: (images: File[]) => void
  children: ReactNode
}

/**
 * Area that takes images by drag and drop or through the file dialog.
 *
 * A transparent native file input covers the whole area, so the browser
 * itself handles both the drop and the click.
 */
export function Dropzone({
  directory = false,
  disabled = false,
  onImages,
  children,
}: DropzoneProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    // lets the same folder be picked again later
    event.target.value = ''
    const images = files.filter((file) => file.type.startsWith('image/'))
    if (images.length > 0) onImages(images)
  }

  return (
    <div className="relative rounded-base border-2 border-dashed border-border bg-secondary-background p-10 text-center font-heading has-[input:disabled]:opacity-60">
      {children}
      <input
        type="file"
        multiple
        accept="image/*"
        disabled={disabled}
        onChange={handleChange}
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        // non-standard attribute that makes the input take a directory
        {...(directory ? { webkitdirectory: '' } : {})}
      />
    </div>
  )
}
