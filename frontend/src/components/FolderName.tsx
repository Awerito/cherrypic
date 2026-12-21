import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@/api/client'

interface FolderNameProps {
  name: string
  /**
   * Called with the new name, trimmed and never empty. Rejects with a 409
   * ApiError when another folder already has that name.
   */
  onRename: (name: string) => Promise<void>
}

/**
 * The folder name as a text field that reads as plain text until touched.
 * Enter or leaving the field saves, Escape puts the old name back, and so
 * does a name that is empty or taken.
 */
export function FolderName({ name, onRename }: FolderNameProps) {
  // why the last rename was refused, until the field is touched again
  const { t } = useTranslation()
  const [refusal, setRefusal] = useState<string | null>(null)

  async function save(field: HTMLInputElement) {
    const typed = field.value.trim()
    // an emptied field goes back to the name it had
    field.value = typed || name
    if (!typed || typed === name) return
    try {
      await onRename(typed)
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 409)) throw error
      field.value = name
      setRefusal(t('admin.folder.name_taken', { name: typed }))
    }
  }

  return (
    <>
      <input
        // a new name from outside starts the field over
        key={name}
        defaultValue={name}
        aria-label={t('admin.folder.name_label')}
        title={t('admin.folder.rename')}
        maxLength={200}
        // a name is not prose: no red underline for words off the dictionary
        spellCheck={false}
        onFocus={() => setRefusal(null)}
        onBlur={(event) => save(event.target)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.currentTarget.value = name
          if (event.key === 'Enter' || event.key === 'Escape') {
            event.currentTarget.blur()
          }
        }}
        // field-sizing-content: as wide as its text, not a fixed box
        className="field-sizing-content max-w-full min-w-8 cursor-text truncate rounded-base border-2 border-transparent bg-transparent px-1 hover:border-border focus:border-border focus:bg-background focus:outline-none"
      />
      {refusal && (
        <span role="alert" className="text-sm whitespace-nowrap text-red-600">
          {refusal}
        </span>
      )}
    </>
  )
}
