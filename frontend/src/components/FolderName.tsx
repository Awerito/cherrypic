interface FolderNameProps {
  name: string
  /** called with the new name, trimmed and never empty */
  onRename: (name: string) => void
}

/**
 * The folder name as a text field that reads as plain text until touched.
 * Enter or leaving the field saves, Escape puts the old name back.
 */
export function FolderName({ name, onRename }: FolderNameProps) {
  return (
    <input
      // a new name from outside starts the field over
      key={name}
      defaultValue={name}
      aria-label="Folder name"
      title="Rename folder"
      maxLength={200}
      // a name is not prose: no red underline for words off the dictionary
      spellCheck={false}
      onBlur={(event) => {
        const typed = event.target.value.trim()
        // an emptied field goes back to the name it had
        event.target.value = typed || name
        if (typed && typed !== name) onRename(typed)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = name
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.currentTarget.blur()
        }
      }}
      // field-sizing-content: as wide as its text, not a fixed box
      className="field-sizing-content max-w-full min-w-8 cursor-text truncate rounded-base border-2 border-transparent bg-transparent px-1 hover:border-border focus:border-border focus:bg-background focus:outline-none"
    />
  )
}
