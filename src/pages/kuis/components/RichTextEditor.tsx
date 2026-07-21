import { useMemo, useCallback } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import ImageExt from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'

interface Props {
  content: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: number
}

function Toolbar({ editor }: { editor: Editor }) {
  const btn = (label: string, action: () => void, isActive?: boolean) => (
    <button
      type="button"
      onMouseDown={(e) => { e.preventDefault(); action() }}
      className={`px-1.5 py-1 text-xs rounded hover:bg-slate-200 dark:hover:bg-zinc-600 font-medium transition-colors ${
        isActive ? 'bg-slate-200 dark:bg-zinc-600 text-brand-600' : 'text-slate-600 dark:text-zinc-300'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-slate-200 dark:border-zinc-600 bg-slate-50 dark:bg-zinc-800 rounded-t-lg">
      {btn('B', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}
      {btn('I', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}
      {btn('U', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline'))}
      <span className="w-px h-4 bg-slate-300 dark:bg-zinc-600 mx-1" />
      {btn('≡', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'))}
      {btn('1.', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'))}
      <span className="w-px h-4 bg-slate-300 dark:bg-zinc-600 mx-1" />
      {btn('⇠', () => editor.chain().focus().setTextAlign('left').run(), editor.isActive({ textAlign: 'left' }))}
      {btn('⇢', () => editor.chain().focus().setTextAlign('right').run(), editor.isActive({ textAlign: 'right' }))}
      {btn('⇡', () => editor.chain().focus().setTextAlign('center').run(), editor.isActive({ textAlign: 'center' }))}
      <span className="w-px h-4 bg-slate-300 dark:bg-zinc-600 mx-1" />
      {btn('⊞', () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
      {btn('∑', () => {
        const formula = prompt('Rumus LaTeX:')
        if (formula) editor.chain().focus().insertContent(` \\(${formula}\\) `).run()
      })}
      <span className="w-px h-4 bg-slate-300 dark:bg-zinc-600 mx-1" />
      {btn('🖼', () => {
        const url = prompt('URL gambar:')
        if (url) editor.chain().focus().setImage({ src: url }).run()
      })}
      <div className="flex-1" />
      <button
        type="button"
        onMouseDown={(e) => { e.preventDefault(); editor.chain().focus().clearNodes().unsetAllMarks().run() }}
        className="text-[10px] text-slate-400 hover:text-red-500"
        title="Hapus format"
      >✕</button>
    </div>
  )
}

export default function RichTextEditor({ content, onChange, placeholder, minHeight = 100 }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      ImageExt,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
    ],
    content,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      if (html !== '<p></p>') {
        onChange(html)
      } else {
        onChange('')
      }
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm dark:prose-invert max-w-none outline-none px-3 py-2 min-h-[80px] text-sm',
        placeholder: placeholder ?? 'Ketik pertanyaan...',
      },
    },
  })

  // Update content when prop changes (new soal selected)
  // We need a key on the parent to force re-mount, or use useEffect
  // For simplicity, we'll use a key prop on the parent component

  if (!editor) return null

  return (
    <div className="border border-slate-200 dark:border-zinc-600 rounded-lg overflow-hidden bg-white dark:bg-zinc-800">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}
