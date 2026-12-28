import { Fragment } from 'react'
import { Phone, Mail, MapPin, Link2 } from 'lucide-react'
import { DEFAULT_CUSTOM_LAYOUT, itemSchemaFor, normalizeTags } from '../data/resumeData'
import { escapeHtml, hasRichMarkup, htmlToPlain, sanitizeHtml } from '../utils/richText'

const PRIMARY_KEYS = {
  education: ['school'],
  work: ['company'],
  project: ['name'],
  certificate: ['name'],
  custom: ['title'],
}
const DATE_KEYS = new Set(['startDate', 'endDate', 'date'])
// 标题/副标题等纯文本位置：若值里带有富文本 HTML，先转为纯文本，避免把 <p> 标签原样显示
const plainText = (v) => {
  const raw = Array.isArray(v) ? v.join('、') : String(v ?? '')
  if (!raw.trim()) return ''
  return hasRichMarkup(raw) ? htmlToPlain(raw) : raw.trim()
}

// 只适合放在标题/日期等纯文本位置的字段（富文本与标签字段由正文区域单独渲染）
const isPlainField = (f) => f.type !== 'richtext' && f.type !== 'tags'

function TagsLine({ value }) {
  const tags = normalizeTags(value)
  if (!tags.length) return null
  return (
    <div className="r-tags">
      {tags.map((tag) => <span className="r-tag" key={tag}>{tag}</span>)}
    </div>
  )
}

function RichBlock({ value, className = '', list = true }) {
  if (!value) return null
  if (hasRichMarkup(value)) {
    return (
      <div
        className={`r-rich ${className}`}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }}
      />
    )
  }
  if (list) {
    const lines = splitLines(value)
    return lines.length
      ? <ul className={`r-bullets ${className}`}>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
      : null
  }
  const text = String(value).trim()
  return text ? <div className={`r-rich ${className}`}>{text}</div> : null
}

function placementOf(module, placements = {}) {
  return placements[module.id] || placements[module.type] || (module.type === 'basic' ? 'left' : 'right')
}

const splitLines = (text) =>
  String(text || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*·]+/, '').trim())
    .filter(Boolean)

const join = (...parts) => parts.filter(Boolean).join(' · ')
const dateRange = (start, end) => [start, end].filter(Boolean).join(' - ')

function BasicView({ basic, variant = 'classic' }) {
  const contacts = [
    { icon: Phone, value: basic.phone },
    { icon: Mail, value: basic.email },
    { icon: MapPin, value: basic.city },
    { icon: Link2, value: basic.links },
  ].filter((c) => c.value)
  const meta = join(basic.gender, basic.age, basic.experience, basic.education)

  if (variant === 'sidebar') {
    return (
      <div className="side-basic">
        <div className="side-avatar">{(basic.name || '简').slice(0, 1)}</div>
        <h1 className="side-name">{basic.name || '你的姓名'}</h1>
        {basic.position && <div className="side-position">{basic.position}</div>}
        {meta && <div className="side-meta">{meta}</div>}
        <div className="side-contacts">
          {contacts.map(({ icon: Icon, value }) => (
            <div className="side-contact-item" key={value}>
              <Icon size={12} />
              <span>{value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === 'modern') {
    return (
      <header className="r-header r-header--modern">
        <div className="modern-name-row">
          <span className="modern-accent-bar" />
          <div>
            <h1 className="r-name">{basic.name || '你的姓名'}</h1>
            {basic.position && <div className="modern-position">{basic.position}</div>}
          </div>
        </div>
        <div className="modern-contact-band">
          {meta && <span className="modern-meta">{meta}</span>}
          {contacts.map(({ icon: Icon, value }) => (
            <span className="modern-chip" key={value}><Icon size={12} />{value}</span>
          ))}
        </div>
      </header>
    )
  }

  if (variant === 'minimal') {
    return (
      <header className="r-header r-header--minimal">
        <h1 className="r-name">{basic.name || '你的姓名'}</h1>
        {basic.position && <div className="minimal-position">{basic.position}</div>}
        <div className="minimal-rule" />
        <div className="minimal-contacts">
          {meta && <span>{meta}</span>}
          {contacts.map(({ icon: Icon, value }) => (
            <span key={value}><Icon size={11} />{value}</span>
          ))}
        </div>
      </header>
    )
  }

  return (
    <header className="r-header r-header--classic">
      <div className="classic-name-row">
        <h1 className="r-name">{basic.name || '你的姓名'}</h1>
        {basic.position && <span className="classic-position">{basic.position}</span>}
      </div>
      <div className="classic-contacts">
        {meta && <span>{meta}</span>}
        {contacts.map(({ icon: Icon, value }) => (
          <span key={value}><Icon size={11} />{value}</span>
        ))}
      </div>
    </header>
  )
}

// 把富文本按顶层块拆成「段落 / 列表项」原子，分页时只在原子之间断页，段落本身不拆开
function parseTopLevelHtml(html) {
  if (typeof document === 'undefined') return [{ html }]
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  const out = []
  Array.from(tpl.content.childNodes).forEach((node) => {
    if (node.nodeType === 3) {
      const text = node.textContent.trim()
      if (text) out.push({ html: escapeHtml(text) })
      return
    }
    if (node.nodeType !== 1) return
    const tag = node.tagName.toLowerCase()
    if (tag === 'ul' || tag === 'ol') {
      const lis = Array.from(node.children).filter((c) => c.tagName.toLowerCase() === 'li')
      if (!lis.length) {
        if (node.textContent.trim()) out.push({ html: node.outerHTML })
        return
      }
      lis.forEach((li) => out.push({ html: `<${tag}>${li.outerHTML}</${tag}>` }))
      return
    }
    if (tag !== 'hr' && !node.textContent.trim()) return
    out.push({ html: node.outerHTML })
  })
  return out
}

// 把一个富文本字段渲染成若干独立的「原子段落」节点（每个都带 data-part 供测量）
function richAtoms(value, { className = '', list = true, keyPrefix = 'p' } = {}) {
  if (!value) return []
  if (!hasRichMarkup(value)) {
    if (list) {
      return splitLines(value).map((line, i) => (
        <ul className={`r-bullets ${className} r-part`} data-part key={`${keyPrefix}:${i}`}>
          <li>{line}</li>
        </ul>
      ))
    }
    const text = String(value).trim()
    return text
      ? [<div className={`r-rich ${className} r-part`} data-part key={`${keyPrefix}:0`}>{text}</div>]
      : []
  }
  const html = sanitizeHtml(value)
  return parseTopLevelHtml(html).map((chunk, i) => (
    <div
      className={`r-rich ${className} r-part`}
      data-part
      key={`${keyPrefix}:${i}`}
      dangerouslySetInnerHTML={{ __html: chunk.html }}
    />
  ))
}

// 把条目拆成「头部（标题/日期）」+「若干正文原子段落」，供分页时在段落之间断页
function buildEntryItem(module, item, variant) {
  const { type } = module
  const schema = itemSchemaFor(type, item)

  if (type === 'summary') {
    const parts = schema.flatMap((field) => richAtoms(item[field.key], {
      className: 'r-summary',
      list: Boolean(field.list),
      keyPrefix: `summary:${field.key}`,
    }))
    return { wrapperClass: 'r-summary-item', head: null, parts }
  }

  if (type === 'skill') {
    const nameField = schema.find((f) => f.key === 'name' && isPlainField(f)) ||
      schema.find((f) => isPlainField(f) && f.type !== 'select' && f.type !== 'date') || null
    const shortFields = schema.filter((f) => f !== nameField && isPlainField(f))
    const tagFields = schema.filter((f) => f.type === 'tags')
    const bodyFields = schema.filter((f) => f.type === 'richtext')
    // 短的单行技能说明保持与名称/等级同行；多段/多行/较长的说明拆成独立段落，便于跨页续排
    const isInline = (f) => {
      const v = item[f.key]
      if (!v) return true
      if (htmlToPlain(v).length > 48) return false
      if (!hasRichMarkup(v)) return true
      const blocks = (String(v).match(/<(?:p|div|li|br)\b/gi) || []).length
      return blocks <= 1
    }
    const inlineFields = bodyFields.filter(isInline)
    const blockFields = bodyFields.filter((f) => !isInline(f))
    const parts = []
    // 名称/等级/标签/短说明放在一个不换行的行内，正文详情拆成独立段落
    if (nameField || shortFields.length || tagFields.length || inlineFields.length) {
      parts.push(
        <div className="r-skill-row" data-part key="skill-row">
          {nameField && (
            <span className="r-skill-name">{plainText(item[nameField.key]) || '未命名技能'}</span>
          )}
          {shortFields.map((f) => {
            const text = plainText(item[f.key])
            return text ? <span className="r-skill-level" key={f.key}>{text}</span> : null
          })}
          {tagFields.map((f) => <TagsLine key={f.key} value={item[f.key]} />)}
          {inlineFields.map((f) => (
            <RichBlock key={f.key} value={item[f.key]} className="r-skill-detail" list={Boolean(f.list)} />
          ))}
        </div>,
      )
    }
    blockFields.forEach((f) => {
      parts.push(...richAtoms(item[f.key], {
        className: 'r-skill-detail',
        list: Boolean(f.list),
        keyPrefix: `skill:${f.key}`,
      }))
    })
    return { wrapperClass: 'r-skill-item', head: null, parts }
  }

  const primaryKey = (PRIMARY_KEYS[type] || []).find((k) =>
    schema.some((f) => f.key === k && isPlainField(f))) ||
    schema.find((f) => isPlainField(f) && !DATE_KEYS.has(f.key))?.key
  const dateFields = schema.filter((f) => isPlainField(f) && (f.type === 'date' || DATE_KEYS.has(f.key)))
  const subtitleFields = schema.filter((f) =>
    f.key !== primaryKey && !dateFields.includes(f) && isPlainField(f))
  const bodyFields = schema.filter((f) => f.type === 'richtext' || f.type === 'tags')

  const title = plainText(item[primaryKey])
  const subtitle = subtitleFields.map((f) => plainText(item[f.key])).filter(Boolean).join(' · ')
  const start = plainText(item.startDate)
  const end = plainText(item.endDate)
  const dateParts = dateFields.map((f) => plainText(item[f.key])).filter(Boolean)
  const showDate = (start || end) ? dateRange(start, end) : dateParts.join(' · ')

  const head = (
    <div className="r-entry-head" data-head key="head">
      <div className="r-entry-titles">
        <span className="r-entry-title">{title || '未命名条目'}</span>
        {subtitle && <span className="r-entry-subtitle">{subtitle}</span>}
      </div>
      {showDate && <span className="r-entry-date">{showDate}</span>}
    </div>
  )
  const parts = bodyFields.flatMap((f) => {
    if (f.type === 'richtext') {
      return richAtoms(item[f.key], {
        className: f.list ? 'r-entry-bullets' : 'r-entry-rich',
        list: Boolean(f.list),
        keyPrefix: `body:${f.key}`,
      })
    }
    const tags = normalizeTags(item[f.key])
    if (!tags.length) return []
    return [
      <div className="r-tags r-part" data-part key={`tags:${f.key}`}>
        {tags.map((tag) => <span className="r-tag" key={tag}>{tag}</span>)}
      </div>,
    ]
  })
  return { wrapperClass: `r-entry r-entry--${variant}`, head, parts }
}

// ============ 版面模型：把简历拆成有序的「块」，供测量与分页使用 ============

const blockAtom = (key, node) => ({ type: 'atom', key, node: <Fragment key={key}>{node}</Fragment> })

function blockSection(module, variant, compact = false) {
  return {
    type: 'section',
    key: module.id,
    variant,
    compact,
    title: module.title,
    items: module.items.map((item, index) => ({
      key: `${module.id}:${index}`,
      ...buildEntryItem(module, item, variant),
    })),
  }
}

function getBasic(modules) {
  const basic = modules.find((m) => m.type === 'basic')
  return basic?.items?.[0] || {}
}

function visibleModules(modules) {
  return modules.filter((m) => m.visible)
}

function BasicAsSection({ basic }) {
  const contacts = [
    basic.phone, basic.email, basic.city, basic.links,
    join(basic.gender, basic.age, basic.experience, basic.education),
  ].filter(Boolean)
  return (
    <div className="r-entry r-basic-as-section">
      <div className="r-entry-head">
        <span className="r-entry-title">{basic.name || '你的姓名'}</span>
        {basic.position && <span className="r-entry-subtitle">{basic.position}</span>}
      </div>
      {contacts.length > 0 && <div className="r-basic-contacts-line">{contacts.join('  ·  ')}</div>}
    </div>
  )
}

function buildSidebarModel(resume) {
  const visible = visibleModules(resume.modules)
  const basic = getBasic(resume.modules)
  const SIDE_TYPES = ['basic', 'skill', 'certificate', 'custom']
  const left = visible.filter((m) => SIDE_TYPES.includes(m.type))
  const right = visible.filter((m) => !SIDE_TYPES.includes(m.type))
  return {
    sheetClass: 'sheet sheet--sidebar',
    sheetAttrs: {},
    flows: [
      {
        key: 'side',
        wrap: { tag: 'aside', className: 'r-sidebar' },
        blocks: [
          ...left.filter((m) => m.type === 'basic').map((m) =>
            blockAtom(`${m.id}:basic`, <BasicView basic={basic} variant="sidebar" />)),
          ...left.filter((m) => m.type !== 'basic').map((m) => blockSection(m, 'sidebar', true)),
        ],
      },
      {
        key: 'main',
        wrap: { tag: 'main', className: 'r-sidebar-main' },
        blocks: right.map((m) => blockSection(m, 'sidebar-main')),
      },
    ],
  }
}

function buildCustomModel(resume) {
  const { modules, settings } = resume
  const layout = { ...DEFAULT_CUSTOM_LAYOUT, ...(settings.customLayout || {}) }
  const visible = visibleModules(modules)
  const basic = getBasic(modules)
  const twoColumns = layout.columns === 2
  const headerVisible = layout.headerStyle !== 'none' &&
    !(layout.headerStyle === 'sidebar' && twoColumns)

  const sheetAttrs = {
    'data-section-style': layout.sectionStyle,
    'data-divider-style': layout.dividerStyle,
    'data-bullet-style': layout.bulletStyle,
    'data-header-align': layout.headerAlign,
    'data-sidebar-bg': layout.sidebarBg,
    'data-columns': twoColumns ? '2' : '1',
  }
  const sheetClass = `sheet sheet--custom ${twoColumns ? 'sheet--custom-2col' : ''} ${headerVisible ? '' : 'has-no-header'}`
    .replace(/\s+/g, ' ').trim()

  if (!twoColumns) {
    return {
      sheetClass,
      sheetAttrs,
      flows: [{
        key: 'main',
        wrap: null,
        blocks: visible.map((m) => {
          if (m.type !== 'basic') return blockSection(m, 'custom-main')
          return headerVisible
            ? blockAtom(`${m.id}:basic`, <BasicView basic={basic} variant={layout.headerStyle} />)
            : blockAtom(`${m.id}:basic`, <BasicAsSection basic={basic} />)
        }),
      }],
    }
  }

  const [sideKey, mainKey] = layout.columnOrder?.[0] === 'right' ? ['right', 'left'] : ['left', 'right']
  const assigned = (m) => (layout.headerStyle === 'sidebar' && m.type === 'basic'
    ? sideKey
    : placementOf(m, layout.placements))
  const sideModules = visible.filter((m) => assigned(m) === sideKey)
  const mainModules = visible.filter((m) => assigned(m) === mainKey)

  const buildZone = (key, mods, isSide) => {
    const blocks = []
    const sideBasicHere = layout.headerStyle === 'sidebar' && isSide &&
      mods.some((m) => m.type === 'basic')
    const basicAsSection = layout.headerStyle === 'none' && mods.some((m) => m.type === 'basic')
    if (sideBasicHere) blocks.push(blockAtom('basic:side', <BasicView basic={basic} variant="sidebar" />))
    mods.filter((m) => m.type !== 'basic').forEach((m) => {
      blocks.push(blockSection(m, isSide ? 'custom-side' : 'custom-main'))
    })
    if (basicAsSection) blocks.push(blockAtom('basic:section', <BasicAsSection basic={basic} />))
    return {
      key,
      wrap: { tag: 'div', className: `c-zone ${isSide ? 'c-zone--side' : 'c-zone--main'}` },
      blocks,
    }
  }

  const sideFlow = buildZone('side', sideModules, true)
  const mainFlow = buildZone('main', mainModules, false)
  return {
    sheetClass,
    sheetAttrs,
    flows: sideKey === 'left' ? [sideFlow, mainFlow] : [mainFlow, sideFlow],
  }
}

export function buildSheetModel(resume) {
  const { modules, settings } = resume

  if (settings.template === 'custom') return buildCustomModel(resume)
  if (settings.template === 'sidebar') return buildSidebarModel(resume)

  const variant = settings.template === 'modern' ? 'modern'
    : settings.template === 'minimal' ? 'minimal'
      : 'classic'
  const visible = visibleModules(modules)
  const basic = getBasic(modules)
  return {
    sheetClass: `sheet sheet--${variant}`,
    sheetAttrs: {},
    flows: [{
      key: 'main',
      wrap: null,
      blocks: visible.map((m) => (
        m.type === 'basic'
          ? blockAtom(`${m.id}:basic`, <BasicView basic={basic} variant={variant} />)
          : blockSection(m, variant)
      )),
    }],
  }
}

function renderItemFull(item) {
  return (
    <div className={item.wrapperClass} data-item-key={item.key} key={item.key}>
      {item.head}
      {item.parts}
    </div>
  )
}

function renderSectionBlock(block) {
  return (
    <section
      key={block.key}
      className={`r-section r-section--${block.variant} ${block.compact ? 'is-compact' : ''}`}
    >
      <h2 className="r-section-title">{block.title}</h2>
      <div className="r-section-body">{block.items.map(renderItemFull)}</div>
    </section>
  )
}

function renderBlocks(blocks) {
  return blocks.map((b) => (b.type === 'atom' ? b.node : renderSectionBlock(b)))
}

// 把一条版面流渲染成「视口 + 多列流」：容器高度固定为一页，内容超过一页时
// 浏览器自动在右侧生成溢出列，每一列就是一页；用 translateX(-页号 * 100%) 显示对应列。
function FlowColumns({ flow, pageIndex = 0, empty = false }) {
  const style = pageIndex ? { transform: `translateX(-${pageIndex * 100}%)` } : undefined
  const body = (
    <div className="pg-viewport">
      <div className="pg-flow" style={style}>
        {empty ? null : renderBlocks(flow.blocks)}
      </div>
    </div>
  )
  if (!flow.wrap) return body
  const Tag = flow.wrap.tag
  return <Tag className={flow.wrap.className}>{body}</Tag>
}

// 完整连续渲染：固定页高 + 多列流，用于隐藏测量每一条流一共分了多少页
export default function ResumeSheet({ resume }) {
  const model = buildSheetModel(resume)
  return (
    <div className={`${model.sheetClass} is-measure`} {...model.sheetAttrs}>
      {model.flows.map((flow) => (
        <Fragment key={flow.key}><FlowColumns flow={flow} /></Fragment>
      ))}
    </div>
  )
}

// 单页渲染：展示某一条流分页后的第 pageIndex 列
export function SheetPage({ model, pageIndex = 0, flowPages = [] }) {
  return (
    <div className={`${model.sheetClass} is-page`} {...model.sheetAttrs}>
      {model.flows.map((flow, fi) => {
        const empty = pageIndex >= (flowPages[fi] ?? 1)
        return (
          <Fragment key={flow.key}>
            <FlowColumns flow={flow} pageIndex={pageIndex} empty={empty} />
          </Fragment>
        )
      })}
    </div>
  )
}
