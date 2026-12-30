/**
 * Original line icons for the file-manager menu entries and the dialog close
 * control. They inherit `currentColor` and are sized by the consuming
 * menu/button stylesheet.
 */

const shared = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
}

/** Pencil for Rename. */
export function RenameIcon() {
  return (
    <svg {...shared} width="16" height="16">
      <path d="M2.5 13.5l.6-2.5L10.9 3.2a1.2 1.2 0 0 1 1.7 0l.2.2a1.2 1.2 0 0 1 0 1.7L5 12.9l-2.5.6Z" />
      <path d="M9.6 4.5l1.9 1.9" />
    </svg>
  )
}

/** Trash can for Delete. */
export function DeleteIcon() {
  return (
    <svg {...shared} width="16" height="16">
      <path d="M3 5h10" />
      <path d="M6 5V3.7h4V5" />
      <path d="M4.5 5l.5 8h6l.5-8" />
      <path d="M6.5 7.5v3.2M9.5 7.5v3.2" />
    </svg>
  )
}

/** Folder with a plus for New folder. */
export function NewFolderIcon() {
  return (
    <svg {...shared} width="16" height="16">
      <path d="M2 5c0-.55.45-1 1-1h2.8l1.3 1.5H13c.55 0 1 .45 1 1V12c0 .55-.45 1-1 1H3c-.55 0-1-.45-1-1V5Z" />
      <path d="M8 7.2v3.1M6.45 8.75h3.1" />
    </svg>
  )
}

/** Empty file with a plus for New file. */
export function NewFileIcon() {
  return (
    <svg {...shared} width="16" height="16">
      <path d="M4.2 2.5h4.4l2.9 2.9v8.1H4.2V2.5Z" />
      <path d="M8.6 2.5v3h2.9" />
      <path d="M8 7.5v3.1M6.45 9.05h3.1" />
    </svg>
  )
}

/** Close glyph for the dialog header. */
export function CloseIcon() {
  return (
    <svg {...shared} width="14" height="14">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}
