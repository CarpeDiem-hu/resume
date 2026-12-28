// 富文本工具：HTML 白名单净化、纯文本与富文本互转

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'DIV', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE',
  'UL', 'OL', 'LI', 'A', 'SPAN', 'BLOCKQUOTE', 'H3', 'H4', 'MARK', 'CODE', 'HR',
])

const DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'LINK', 'META'])

const SAFE_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|[a-zA-Z]{3,20})$/

const RICH_TAG_RE = /<\s*\/?\s*(p|div|br|ul|ol|li|strong|b|em|i|u|s|strike|a|span|font|blockquote|h3|h4|mark|code|hr)\b/i

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function hasRichMarkup(value) {
  return typeof value === 'string' && RICH_TAG_RE.test(value)
}

function safeUrl(url) {
  const trimmed = String(url || '').trim()
  if (!trimmed) return ''
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed
  if (/^[\w./#?&=%+-]+$/.test(trimmed) && !/^(javascript|vbscript|data):/i.test(trimmed)) return trimmed
  return ''
}

function cleanStyle(raw) {
  const result = []
  for (const decl of String(raw || '').split(';')) {
    const idx = decl.indexOf(':')
    if (idx === -1) continue
    const key = decl.slice(0, idx).trim().toLowerCase()
    const val = decl.slice(idx + 1).trim()
    if ((key === 'color' || key === 'background-color') && SAFE_COLOR.test(val)) {
      result.push(`${key}: ${val}`)
    }
  }
  return result.join('; ')
}

function serializeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent)
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const tag = node.tagName.toUpperCase()
  if (DROP_TAGS.has(tag)) return ''
  const inner = Array.from(node.childNodes).map(serializeNode).join('')

  // execCommand('foreColor') 在 Chrome 中生成 <font color>，转换成安全的 span
  if (tag === 'FONT') {
    const color = node.getAttribute('color')
    return color && SAFE_COLOR.test(color)
      ? `<span style="color: ${color}">${inner}</span>`
      : inner
  }

  if (!ALLOWED_TAGS.has(tag)) return inner

  let attrs = ''
  if (tag === 'A') {
    const href = safeUrl(node.getAttribute('href'))
    if (href) {
      attrs = ` href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`
    }
  }
  if (tag === 'SPAN') {
    const style = cleanStyle(node.getAttribute('style'))
    if (style) attrs = ` style="${escapeHtml(style)}"`
  }
  if (tag === 'BR' || tag === 'HR') return `<${tag.toLowerCase()}${attrs}>`
  return `<${tag.toLowerCase()}${attrs}>${inner}</${tag.toLowerCase()}>`
}

export function sanitizeHtml(html) {
  const value = String(html ?? '')
  if (!value) return ''
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    return value
  }
  const doc = new DOMParser().parseFromString(value, 'text/html')
  return Array.from(doc.body.childNodes).map(serializeNode).join('')
}

export function htmlToPlain(html) {
  const value = String(html ?? '')
  if (!value) return ''
  if (typeof document === 'undefined') return value.replace(/<[^>]+>/g, '').trim()
  const withBreaks = value
    .replace(/<\/(p|div|li|h3|h4|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
  const el = document.createElement('div')
  el.innerHTML = withBreaks
  return (el.textContent || '').replace(/\n{2,}/g, '\n').trim()
}

export function plainToHtml(text, { list = true } = {}) {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*·]+/, '').trim())
    .filter(Boolean)
  if (!lines.length) return ''
  if (!list) return lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')
  return `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>`
}

export function toRichHtml(value, { list = true } = {}) {
  if (!value) return ''
  return hasRichMarkup(value) ? sanitizeHtml(value) : plainToHtml(value, { list })
}
