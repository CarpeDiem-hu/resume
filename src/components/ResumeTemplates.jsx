import { Phone, Mail, MapPin, Link2 } from 'lucide-react'
import { DEFAULT_CUSTOM_LAYOUT, itemSchemaFor, normalizeTags } from '../data/resumeData'
import { hasRichMarkup, htmlToPlain, sanitizeHtml } from '../utils/richText'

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

function Entry({ module, item, variant }) {
  const { type } = module
  const schema = itemSchemaFor(type, item)

  if (type === 'summary') {
    return (
      <>
        {schema.map((field) => (
          <RichBlock
            key={field.key}
            value={item[field.key]}
            className="r-summary"
            list={Boolean(field.list)}
          />
        ))}
      </>
    )
  }

  if (type === 'skill') {
    const nameField = schema.find((f) => f.key === 'name' && isPlainField(f)) ||
      schema.find((f) => isPlainField(f) && f.type !== 'select' && f.type !== 'date') || null
    const shortFields = schema.filter((f) => f !== nameField && isPlainField(f))
    const bodyFields = schema.filter((f) => f.type === 'richtext' || f.type === 'tags')
    return (
      <div className="r-skill-row">
        {nameField && (
          <span className="r-skill-name">{plainText(item[nameField.key]) || '未命名技能'}</span>
        )}
        {shortFields.map((f) => {
          const text = plainText(item[f.key])
          return text ? <span className="r-skill-level" key={f.key}>{text}</span> : null
        })}
        {bodyFields.map((f) => f.type === 'richtext'
          ? <RichBlock key={f.key} value={item[f.key]} className="r-skill-detail" list={Boolean(f.list)} />
          : <TagsLine key={f.key} value={item[f.key]} />)}
      </div>
    )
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

  return (
    <div className={`r-entry r-entry--${variant}`}>
      <div className="r-entry-head">
        <div className="r-entry-titles">
          <span className="r-entry-title">{title || '未命名条目'}</span>
          {subtitle && <span className="r-entry-subtitle">{subtitle}</span>}
        </div>
        {showDate && <span className="r-entry-date">{showDate}</span>}
      </div>
      {bodyFields.map((f) => f.type === 'richtext'
        ? <RichBlock
            key={f.key}
            value={item[f.key]}
            className={f.list ? 'r-entry-bullets' : 'r-entry-rich'}
            list={Boolean(f.list)}
          />
        : <TagsLine key={f.key} value={item[f.key]} />)}
    </div>
  )
}

function Section({ module, variant = 'classic', compact = false }) {
  return (
    <section className={`r-section r-section--${variant} ${compact ? 'is-compact' : ''}`}>
      <h2 className="r-section-title">{module.title}</h2>
      <div className="r-section-body">
        {module.items.map((item, i) => (
          <Entry key={i} module={module} item={item} variant={variant} />
        ))}
      </div>
    </section>
  )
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

function CustomZone({ modules, basic, isSide, headerStyle }) {
  const sideBasicHere = headerStyle === 'sidebar' && isSide &&
    modules.some((m) => m.type === 'basic')
  const basicAsSection = headerStyle === 'none' &&
    modules.some((m) => m.type === 'basic')

  return (
    <div className={`c-zone ${isSide ? 'c-zone--side' : 'c-zone--main'}`}>
      {sideBasicHere && <BasicView basic={basic} variant="sidebar" />}
      {modules.filter((m) => m.type !== 'basic').map((m) => (
        <Section key={m.id} module={m} variant={isSide ? 'custom-side' : 'custom-main'} />
      ))}
      {basicAsSection && <BasicAsSection basic={basic} />}
    </div>
  )
}

export function CustomSheet({ resume }) {
  const { modules, settings } = resume
  const layout = { ...DEFAULT_CUSTOM_LAYOUT, ...(settings.customLayout || {}) }
  const visible = visibleModules(modules)
  const basic = getBasic(modules)
  const twoColumns = layout.columns === 2
  const headerVisible = layout.headerStyle !== 'none' &&
    !(layout.headerStyle === 'sidebar' && twoColumns)

  const attrs = {
    'data-section-style': layout.sectionStyle,
    'data-divider-style': layout.dividerStyle,
    'data-bullet-style': layout.bulletStyle,
    'data-header-align': layout.headerAlign,
    'data-sidebar-bg': layout.sidebarBg,
    'data-columns': twoColumns ? '2' : '1',
  }

  if (!twoColumns) {
    return (
      <div className={`sheet sheet--custom ${headerVisible ? '' : 'has-no-header'}`} {...attrs}>
        {visible.map((m) => {
          if (m.type === 'basic') {
            return headerVisible
              ? <BasicView key={m.id} basic={basic} variant={layout.headerStyle} />
              : <BasicAsSection key={m.id} basic={basic} />
          }
          return <Section key={m.id} module={m} variant="custom-main" />
        })}
      </div>
    )
  }

  const [sideKey, mainKey] = layout.columnOrder?.[0] === 'right' ? ['right', 'left'] : ['left', 'right']
  const assigned = (m) => (layout.headerStyle === 'sidebar' && m.type === 'basic'
    ? sideKey
    : placementOf(m, layout.placements))
  const sideModules = visible.filter((m) => assigned(m) === sideKey)
  const mainModules = visible.filter((m) => assigned(m) === mainKey)
  const sideFirst = sideKey === 'left'

  const sideZone = (
    <CustomZone key="side" modules={sideModules} basic={basic} isSide headerStyle={layout.headerStyle} />
  )
  const mainZone = (
    <CustomZone key="main" modules={mainModules} basic={basic} isSide={false} headerStyle={layout.headerStyle} />
  )

  return (
    <div className={`sheet sheet--custom sheet--custom-2col ${headerVisible ? '' : 'has-no-header'}`} {...attrs}>
      {sideFirst ? [sideZone, mainZone] : [mainZone, sideZone]}
    </div>
  )
}

export default function ResumeSheet({ resume }) {
  const { modules, settings } = resume

  if (settings.template === 'custom') {
    return <CustomSheet resume={resume} />
  }

  const visible = visibleModules(modules)
  const basic = getBasic(modules)

  if (settings.template === 'sidebar') {
    const left = visible.filter((m) => ['basic', 'skill', 'certificate', 'custom'].includes(m.type))
    const right = visible.filter((m) => !['basic', 'skill', 'certificate', 'custom'].includes(m.type))
    return (
      <div className="sheet sheet--sidebar">
        <aside className="r-sidebar">
          <BasicView basic={basic} variant="sidebar" />
          {left.filter((m) => m.type !== 'basic').map((m) => (
            <Section key={m.id} module={m} variant="sidebar" compact />
          ))}
        </aside>
        <main className="r-sidebar-main">
          {right.map((m) => <Section key={m.id} module={m} variant="sidebar-main" />)}
        </main>
      </div>
    )
  }

  const variant = settings.template === 'modern' ? 'modern'
    : settings.template === 'minimal' ? 'minimal'
      : 'classic'

  return (
    <div className={`sheet sheet--${variant}`}>
      {visible.map((m) => (
        m.type === 'basic'
          ? <BasicView key={m.id} basic={basic} variant={variant} />
          : <Section key={m.id} module={m} variant={variant} />
      ))}
    </div>
  )
}
