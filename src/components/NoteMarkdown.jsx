import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// Renders an internal note's markdown. Raw HTML is not rendered, so a note
// cannot inject markup. Older plain-text notes render the same as before:
// single line breaks are kept.
const components = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0 whitespace-pre-line">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-6 my-2 flex flex-col gap-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-6 my-2 flex flex-col gap-1">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="border-l-4 border-[#FFE2A4] pl-3 my-2 text-gray-700">{children}</blockquote>,
  h1: ({ children }) => <p className="my-2 font-bold">{children}</p>,
  h2: ({ children }) => <p className="my-2 font-bold">{children}</p>,
  h3: ({ children }) => <p className="my-2 font-bold">{children}</p>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand underline hover:text-brand-dark">{children}</a>
  ),
  pre: ({ children }) => <pre className="bg-gray-900 text-gray-100 rounded-lg p-3 my-2 overflow-x-auto text-sm">{children}</pre>,
  code: ({ className, children }) => className
    ? <code className={className}>{children}</code>
    : <code className="bg-white/70 text-gray-900 rounded px-1 py-0.5 text-[0.9em]">{children}</code>,
}

export default function NoteMarkdown({ text }) {
  return (
    <div className="text-[15px] leading-relaxed text-gray-900 break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{text ?? ''}</ReactMarkdown>
    </div>
  )
}
