import { useRef } from 'react'
import { Bold, Italic, Link2, List, ListOrdered, Code, Quote } from 'lucide-react'

// A small rich-text editor for internal notes. The note is stored as markdown,
// so a plain-text note (everything written before this existed) is still valid,
// and the toolbar just inserts the markdown for the agent. Notes are never
// emailed, so nothing downstream needs to understand the formatting.

const SELECTION_PLACEHOLDER = { bold: 'bold text', italic: 'italic text', code: 'code', link: 'link text' }

export default function NoteEditor({ value, onChange, placeholder }) {
  const ref = useRef(null)

  function apply(fn) {
    const el = ref.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e } = el
    const { text, selStart, selEnd } = fn(value, s, e)
    onChange(text)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(selStart, selEnd)
    })
  }

  const wrap = (before, after, key) => () =>
    apply((v, s, e) => {
      const sel = v.slice(s, e) || SELECTION_PLACEHOLDER[key]
      const text = v.slice(0, s) + before + sel + after + v.slice(e)
      return { text, selStart: s + before.length, selEnd: s + before.length + sel.length }
    })

  // Prefix every selected line (e.g. "- " or "1. " or "> ").
  const prefixLines = (prefixFor) => () =>
    apply((v, s, e) => {
      const start = v.lastIndexOf('\n', s - 1) + 1
      let end = v.indexOf('\n', e)
      if (end === -1) end = v.length
      const lines = v.slice(start, end).split('\n')
      const out = lines.map((l, i) => prefixFor(i) + l).join('\n')
      return { text: v.slice(0, start) + out + v.slice(end), selStart: start, selEnd: start + out.length }
    })

  const link = () =>
    apply((v, s, e) => {
      const sel = v.slice(s, e) || SELECTION_PLACEHOLDER.link
      const url = 'https://'
      const text = v.slice(0, s) + `[${sel}](${url})` + v.slice(e)
      const urlStart = s + sel.length + 3
      return { text, selStart: urlStart, selEnd: urlStart + url.length }
    })

  function onKeyDown(ev) {
    if (!(ev.ctrlKey || ev.metaKey)) return
    if (ev.key === 'b') { ev.preventDefault(); wrap('**', '**', 'bold')() }
    else if (ev.key === 'i') { ev.preventDefault(); wrap('*', '*', 'italic')() }
    else if (ev.key === 'k') { ev.preventDefault(); link() }
  }

  const tools = [
    { label: 'Bold (Ctrl+B)', icon: Bold, run: wrap('**', '**', 'bold') },
    { label: 'Italic (Ctrl+I)', icon: Italic, run: wrap('*', '*', 'italic') },
    { label: 'Bulleted list', icon: List, run: prefixLines(() => '- ') },
    { label: 'Numbered list', icon: ListOrdered, run: prefixLines((i) => `${i + 1}. `) },
    { label: 'Quote', icon: Quote, run: prefixLines(() => '> ') },
    { label: 'Code', icon: Code, run: wrap('`', '`', 'code') },
    { label: 'Link (Ctrl+K)', icon: Link2, run: link },
  ]

  return (
    <div className="border border-gray-300 rounded-lg bg-white overflow-hidden">
      <div className="flex flex-wrap gap-1 p-1.5 border-b border-gray-200 bg-gray-50" role="toolbar" aria-label="Formatting">
        {tools.map(({ label, icon: Icon, run }) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
            className="w-8 h-8 flex items-center justify-center rounded text-gray-700 hover:bg-gray-200"
          >
            <Icon size={16} />
          </button>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="block w-full min-h-[120px] p-3 text-[15px] resize-y outline-none"
      />
    </div>
  )
}
