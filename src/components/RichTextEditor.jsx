import { useEffect, useRef, useState } from 'react'
import {
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
  Link2, Palette, Highlighter, RemoveFormatting, Undo2, X,
} from 'lucide-react'
import { htmlToPlain, sanitizeHtml } from '../utils/richText'

const TEXT_COLORS = [
  { name: '默认', value: '#374151' },
  { name: '主题蓝', value: '#2563eb' },
  { name: '红色', value: '#dc2626' },
  { name: '绿色', value: '#059669' },
  { name: '橙色', value: '#d97706' },
  { name: '紫色', value: '#7c3aed' },
]

const HIGHLIGHT_COLORS = [
  { name: '清除高亮', value: 'transparent' },
  { name: '黄色', value: '#fef08a' },
  { name: '绿色', value: '#bbf7d0' },
  { name: '蓝色', value: '#bfdbfe' },
  { name: '红色', value: '#fecaca' },
  { name: '紫色', value: '#f3e8ff' },
]

const FORMAT_COMMANDS = [
  { cmd: 'bold', icon: Bold, label: '加粗 (Ctrl+B)' },
  { cmd: 'italic', icon: Italic, label: '斜体 (Ctrl+I)' },
  { cmd: 'underline', icon: Underline, label: '下划线 (Ctrl+U)' },
  { cmd: 'strikeThrough', icon: Strikethrough, label: '删除线' },
  { cmd: 'insertUnorderedList', icon: List, label: '无序列表' },
  { cmd: 'insertOrderedList', icon: ListOrdered, label: '有序列表' },
]

export default function RichTextEditor({ value, onChange, placeholder, list = true, ariaLabel }) {
  const editorRef = useRef(null)
  const lastEmitted = useRef(null)
  const savedRange = useRef(null)
  const [active, setActive] = useState({})
  const [popover, setPopover] = useState(null)
  const [url, setUrl] = useState('')

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    const next = value || ''
    if (lastEmitted.current === next && el.innerHTML === next) return
    if (el.innerHTML !== next) el.innerHTML = next
    lastEmitted.current = next
  }, [value])

  useEffect(() => {
    const onSelectionChange = () => {
      const el = editorRef.current
      const sel = window.getSelection()
      if (!el || !sel?.rangeCount || !el.contains(sel.anchorNode)) return
      const next = {}
      for (const { cmd } of FORMAT_COMMANDS) {
        try { next[cmd] = document.queryCommandState(cmd) } catch { next[cmd] = false }
      }
      setActive(next)
    }
    document.addEventListener('selectionchange', onSelectionChange)
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [])

  const emit = () => {
    const el = editorRef.current
    if (!el) return
    const html = sanitizeHtml(el.innerHTML)
    const plain = htmlToPlain(html)
    const final = plain ? html : ''
    lastEmitted.current = final
    onChange(final)
  }

  const saveSelection = () => {
    const sel = window.getSelection()
    if (sel?.rangeCount && editorRef.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange()
    }
  }

  const restoreSelection = () => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    const range = savedRange.current
    if (range && el.contains(range.commonAncestorContainer)) {
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
    }
  }

  const exec = (cmd, arg) => {
    restoreSelection()
    document.execCommand(cmd, false, arg)
    emit()
    savedRange.current = null
  }

  const togglePopover = (name) => {
    saveSelection()
    setPopover((prev) => (prev === name ? null : name))
    if (name === 'link') setUrl('')
  }

  const applyColor = (cmd, color) => {
    exec(cmd, color)
    setPopover(null)
  }

  const applyLink = () => {
    const trimmed = url.trim()
    if (/^(https?:|mailto:|tel:)/i.test(trimmed) || /^[\w./#?&=%+-]+$/.test(trimmed)) {
      restoreSelection()
      const sel = window.getSelection()
      if (sel?.isCollapsed) {
        document.execCommand('insertHTML', false,
          `<a href="${trimmed.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${trimmed}</a>`)
      } else {
        document.execCommand('createLink', false, trimmed)
      }
      emit()
    }
    setPopover(null)
  }

  const onPaste = (e) => {
    e.preventDefault()
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    if (html) {
      document.execCommand('insertHTML', false, sanitizeHtml(html))
    } else {
      document.execCommand('insertText', false, text)
    }
    emit()
  }

  const onBlur = () => {
    const el = editorRef.current
    if (el && el.innerHTML === '<br>') {
      el.innerHTML = ''
      emit()
    }
  }

  return (
    <div className="rich-field">
      <div className="rich-toolbar">
        {FORMAT_COMMANDS.map(({ cmd, icon: Icon, label }) => (
          <button
            key={cmd}
            type="button"
            className={`rich-tool ${active[cmd] ? 'is-active' : ''}`}
            title={label}
            onMouseDown={(e) => { e.preventDefault(); saveSelection() }}
            onClick={() => exec(cmd)}
          ><Icon size={13} /></button>
        ))}
        <span className="rich-tool-sep" />
        <button
          type="button"
          className={`rich-tool ${popover === 'color' ? 'is-active' : ''}`}
          title="文字颜色"
          onMouseDown={(e) => { e.preventDefault(); saveSelection() }}
          onClick={() => togglePopover('color')}
        ><Palette size={13} /></button>
        <button
          type="button"
          className={`rich-tool ${popover === 'highlight' ? 'is-active' : ''}`}
          title="高亮背景"
          onMouseDown={(e) => { e.preventDefault(); saveSelection() }}
          onClick={() => togglePopover('highlight')}
        ><Highlighter size={13} /></button>
        <button
          type="button"
          className={`rich-tool ${popover === 'link' ? 'is-active' : ''}`}
          title="插入链接"
          onMouseDown={(e) => { e.preventDefault(); saveSelection() }}
          onClick={() => togglePopover('link')}
        ><Link2 size={13} /></button>
        <span className="rich-tool-sep" />
        <button
          type="button"
          className="rich-tool"
          title="撤销"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec('undo')}
        ><Undo2 size={13} /></button>
        <button
          type="button"
          className="rich-tool"
          title="清除格式"
          onMouseDown={(e) => { e.preventDefault(); saveSelection() }}
          onClick={() => exec('removeFormat')}
        ><RemoveFormatting size={13} /></button>
        <span className="rich-tool-hint">{list ? '每行一条' : '支持富文本'}</span>

        {popover === 'color' && (
          <div className="rich-popover" onMouseDown={(e) => e.preventDefault()}>
            {TEXT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className="rich-swatch"
                style={{ background: c.value }}
                title={c.name}
                onClick={() => applyColor('foreColor', c.value)}
              />
            ))}
          </div>
        )}
        {popover === 'highlight' && (
          <div className="rich-popover" onMouseDown={(e) => e.preventDefault()}>
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={`rich-swatch ${c.value === 'transparent' ? 'is-clear' : ''}`}
                style={c.value === 'transparent' ? undefined : { background: c.value }}
                title={c.name}
                onClick={() => applyColor('hiliteColor', c.value)}
              />
            ))}
          </div>
        )}
        {popover === 'link' && (
          <div className="rich-popover rich-popover--link" onMouseDown={(e) => e.preventDefault()}>
            <input
              type="url"
              className="rich-url-input"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') applyLink(); if (e.key === 'Escape') setPopover(null) }}
            />
            <button type="button" className="icon-btn tiny" onClick={applyLink} title="应用链接">确定</button>
            <button type="button" className="icon-btn tiny" onClick={() => setPopover(null)} title="取消"><X size={13} /></button>
          </div>
        )}
      </div>
      <div
        ref={editorRef}
        className="rich-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={ariaLabel || placeholder}
        aria-multiline="true"
        data-placeholder={placeholder}
        onInput={emit}
        onKeyUp={() => {
          const el = editorRef.current
          const sel = window.getSelection()
          if (el && sel?.anchorNode && el.contains(sel.anchorNode)) {
            const next = {}
            for (const { cmd } of FORMAT_COMMANDS) {
              try { next[cmd] = document.queryCommandState(cmd) } catch { next[cmd] = false }
            }
            setActive(next)
          }
        }}
        onPaste={onPaste}
        onBlur={onBlur}
      />
    </div>
  )
}
