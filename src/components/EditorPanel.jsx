import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  GripVertical, Eye, EyeOff, ChevronDown, ChevronUp, Plus, Trash2,
  ArrowUp, ArrowDown, ArrowDownUp, Palette, ListChecks, X, WandSparkles, SlidersHorizontal, Calendar, Check,
} from 'lucide-react'
import {
  MODULE_META, defaultSchemaFor, itemSchemaFor,
  normalizeTags, createEmptyItem,
} from '../data/resumeData'
import { htmlToPlain, toRichHtml } from '../utils/richText'
import { useFlipReorder } from '../utils/useFlipReorder'
import ModuleIcon from './ModuleIcon'
import StylePanel from './StylePanel'
import CustomTemplatePanel from './CustomTemplatePanel'
import RichTextEditor from './RichTextEditor'
import ItemSchemaPanel from './ItemSchemaPanel'

let uid = 0
const nextId = (prefix) => `${prefix}_${Date.now()}_${++uid}`

const hashStr = (str) => {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

// 为条目生成稳定的标识（用于排序弹层的 FLIP 动画），内容相同的条目用序号区分
function buildItemKeys(items) {
  const seen = new Map()
  return items.map((item) => {
    let base = ''
    try { base = JSON.stringify(item) } catch { base = String(Math.random()) }
    const n = seen.get(base) || 0
    seen.set(base, n + 1)
    return `it_${hashStr(base)}_${n}`
  })
}

// 排序弹层中显示的条目标题：取条目中第一个非空文本（通常为公司/学校/项目名）
function itemSortLabel(item, index) {
  const val = Object.entries(item || {})
    .filter(([k]) => k !== 'schema')
    .map(([, v]) => {
      if (Array.isArray(v)) return v.join('、')
      return typeof v === 'string' ? htmlToPlain(v).split('\n')[0].trim() : ''
    })
    .find(Boolean)
  return val || `未命名条目 ${index + 1}`
}

function TagsInput({ value, onChange, placeholder }) {
  const tags = normalizeTags(value)
  const [draft, setDraft] = useState('')

  const commit = (raw) => {
    const parts = String(raw || '').split(/[,，、;；]/).map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    onChange(normalizeTags([...tags, ...parts]))
    setDraft('')
  }

  return (
    <div className="tags-input">
      {tags.map((tag) => (
        <span className="tags-chip" key={tag}>
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            title={`移除 ${tag}`}
          ><X size={11} /></button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
            e.preventDefault()
            commit(draft)
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1))
          }
        }}
        onBlur={() => commit(draft)}
        placeholder={tags.length ? '继续添加…' : (placeholder || '输入后按回车，多个用逗号分隔')}
      />
    </div>
  )
}

function DateField({ value, onChange, placeholder }) {
  const str = typeof value === 'string' ? value : ''
  const pickerValue = /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : ''
  return (
    <div className="date-field">
      <input
        className="field-input"
        type="text"
        value={str}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || '如：2022.05 或 至今'}
      />
      <label className="date-picker-btn" title="选择日期">
        <Calendar size={14} />
        <input
          type="date"
          value={pickerValue}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value.replace(/-/g, '.'))
          }}
        />
      </label>
    </div>
  )
}

function Field({ field, value, onChange }) {
  const Tag = field.type === 'richtext' ? 'div' : 'label'
  const common = {
    className: 'field-input',
    value: field.type === 'tags' ? '' : (value ?? ''),
    placeholder: field.placeholder,
    onChange: (e) => onChange(e.target.value),
  }

  return (
    <Tag className={`field field-span-${field.span || 1}`}>
      <span className="field-label">
        {field.label}
        {field.type === 'richtext' && <em className="field-rich-badge">富文本</em>}
        {field.type === 'tags' && <em className="field-type-badge">标签</em>}
        {field.type === 'date' && <em className="field-type-badge">日期</em>}
      </span>
      {field.type === 'richtext' ? (
        <RichTextEditor
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          list={Boolean(field.list)}
          ariaLabel={`${field.label}（富文本）`}
        />
      ) : field.type === 'tags' ? (
        <TagsInput value={value} onChange={onChange} placeholder={field.placeholder} />
      ) : field.type === 'date' ? (
        <DateField value={value} onChange={onChange} placeholder={field.placeholder} />
      ) : field.type === 'select' ? (
        <select {...common}>
          <option value="">请选择</option>
          {(field.options || []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
        </select>
      ) : (
        <input {...common} type="text" />
      )}
    </Tag>
  )
}

function ModuleCard({
  module, index, total, dragId, overId, basicPinned,
  onDragStart, onDragEnter, onDragEnd, onDrop, onMoveModule,
  onUpdate, onAddItem, onUpdateItem, onDeleteItem, onMoveItem, onDeleteModule,
  onReorderItems, onSortItems, onSchemaChange, onResetSchema,
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [schemaOpen, setSchemaOpen] = useState(null)
  const [dragItem, setDragItem] = useState(null)
  const [itemDropAt, setItemDropAt] = useState(null)
  const itemDragRef = useRef(null)
  const bodyRef = useRef(null)
  const itemFlipRef = useRef(null)
  const [sortOpen, setSortOpen] = useState(false)
  const [sortDraft, setSortDraft] = useState(null) // 排序弹层中的草稿顺序（元素为条目原始索引）
  const [sortDrag, setSortDrag] = useState(null)
  const [sortDropAt, setSortDropAt] = useState(null)
  const sortDragRef = useRef(null)
  const sortListRef = useRef(null)
  const sortPopRef = useRef(null)
  const sortBtnRef = useRef(null)
  const sortHoverTimer = useRef(null)
  const sortCloseTimer = useRef(null)
  const sortClosedAt = useRef(0)
  const [sortUp, setSortUp] = useState(false)
  const meta = MODULE_META[module.type]
  const isSingle = Boolean(meta.single)
  const pinned = basicPinned && module.type === 'basic'

  // 条目重排后的 FLIP 过渡动画（条目以索引作为 key，按旧位置 -> 新位置映射计算位移）
  useLayoutEffect(() => {
    const pending = itemFlipRef.current
    if (!pending) return
    itemFlipRef.current = null
    const body = bodyRef.current
    if (!body) return
    const nodes = [...body.querySelectorAll('.item-block')]
    nodes.forEach((node, i) => {
      const oldTop = pending.get(i)
      if (oldTop == null) return
      const delta = oldTop - node.getBoundingClientRect().top
      if (Math.abs(delta) < 1) return
      node.style.transition = 'none'
      node.style.transform = `translateY(${delta}px)`
      node.style.zIndex = '3'
      requestAnimationFrame(() => {
        node.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
        node.style.transform = ''
        setTimeout(() => {
          node.style.transition = ''
          node.style.zIndex = ''
        }, 260)
      })
    })
  })

  const endItemDrag = () => {
    itemDragRef.current = null
    setDragItem(null)
    setItemDropAt(null)
  }

  const onItemDragStart = (e, idx) => {
    itemDragRef.current = idx
    setDragItem(idx)
    setItemDropAt(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', `item:${idx}`)
    e.stopPropagation()
  }

  const updateItemDropAt = (e) => {
    const body = bodyRef.current
    if (!body || itemDragRef.current === null) return
    const blocks = [...body.querySelectorAll('.item-block')]
    let at = blocks.length
    for (let i = 0; i < blocks.length; i++) {
      const rect = blocks[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) {
        at = i
        break
      }
    }
    setItemDropAt((prev) => (prev === at ? prev : at))
  }

  const onItemDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const from = itemDragRef.current
    const at = itemDropAt
    const body = bodyRef.current
    endItemDrag()
    if (from == null || at == null || !body) return
    const to = at > from ? at - 1 : at
    if (to === from || to < 0 || to >= module.items.length) return
    const oldTops = [...body.querySelectorAll('.item-block')].map((n) => n.getBoundingClientRect().top)
    const order = module.items.map((_, i) => i)
    const [movedIdx] = order.splice(from, 1)
    order.splice(to, 0, movedIdx)
    const flipMap = new Map()
    order.forEach((oldIdx, newIdx) => flipMap.set(newIdx, oldTops[oldIdx]))
    itemFlipRef.current = flipMap
    onReorderItems(module.id, from, to)
  }

  // ---- 模块头部「排序」弹层：悬停/点击弹出，拖动调整草稿顺序，保存后生效 ----
  const sortKeys = buildItemKeys(module.items)
  const draftOrder = sortDraft || module.items.map((_, i) => i)
  useFlipReorder(sortListRef, sortOpen ? draftOrder.map((i) => sortKeys[i]).join('|') : '', 'data-sort-id')

  useEffect(() => {
    if (sortOpen && sortDraft && sortDraft.length !== module.items.length) {
      setSortDraft(module.items.map((_, i) => i))
    }
  }, [sortOpen, sortDraft, module.items.length])

  const clearSortTimers = () => {
    clearTimeout(sortHoverTimer.current)
    clearTimeout(sortCloseTimer.current)
  }

  const endSortDrag = () => {
    sortDragRef.current = null
    setSortDrag(null)
    setSortDropAt(null)
  }

  const openSort = () => {
    clearSortTimers()
    setSortUp(false)
    setSortDraft((prev) => (prev && prev.length === module.items.length ? prev : module.items.map((_, i) => i)))
    setSortDropAt(null)
    setSortOpen(true)
  }

  const closeSort = () => {
    clearSortTimers()
    sortClosedAt.current = Date.now()
    endSortDrag()
    setSortOpen(false)
    setSortDraft(null)
  }

  const hoverOpenSort = () => {
    clearTimeout(sortCloseTimer.current)
    clearTimeout(sortHoverTimer.current)
    if (sortOpen || Date.now() - sortClosedAt.current < 350) return
    sortHoverTimer.current = setTimeout(() => openSort(), 140)
  }

  const hoverKeepSort = () => {
    clearTimeout(sortCloseTimer.current)
    clearTimeout(sortHoverTimer.current)
  }

  const hoverLeaveSort = () => {
    clearTimeout(sortHoverTimer.current)
    if (sortDragRef.current !== null) return
    sortCloseTimer.current = setTimeout(() => {
      endSortDrag()
      setSortOpen(false)
      setSortDraft(null)
    }, 220)
  }

  useEffect(() => {
    if (!sortOpen) return undefined
    // 弹层下方空间不足时自动向上弹出，避免被滚动区域底部裁切
    const raf = requestAnimationFrame(() => {
      const pop = sortPopRef.current
      const scroller = pop?.closest('.editor-scroll')
      if (!pop || !scroller) return
      const pr = pop.getBoundingClientRect()
      const sr = scroller.getBoundingClientRect()
      if (pr.bottom > sr.bottom - 8 && pr.top - sr.top > sr.bottom - pr.bottom) setSortUp(true)
    })
    const onDown = (e) => {
      if (sortPopRef.current?.contains(e.target) || sortBtnRef.current?.contains(e.target)) return
      closeSort()
    }
    const onKey = (e) => { if (e.key === 'Escape') closeSort() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [sortOpen])

  const onSortDragStart = (e, pos) => {
    sortDragRef.current = pos
    setSortDrag(pos)
    setSortDropAt(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', `sort:${pos}`)
    e.stopPropagation()
  }

  const updateSortDropAt = (e) => {
    const list = sortListRef.current
    if (!list || sortDragRef.current === null) return
    const rows = [...list.querySelectorAll('[data-sort-id]')]
    let at = rows.length
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) {
        at = i
        break
      }
    }
    setSortDropAt((prev) => (prev === at ? prev : at))
  }

  const onSortDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const from = sortDragRef.current
    const at = sortDropAt
    endSortDrag()
    if (from == null || at == null) return
    const to = at > from ? at - 1 : at
    if (to === from || to < 0 || to >= draftOrder.length) return
    // 只更新草稿顺序，点击「保存」后才真正应用
    setSortDraft((prev) => {
      const next = [...(prev || module.items.map((_, i) => i))]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const saveSort = () => {
    const order = sortDraft || module.items.map((_, i) => i)
    const changed = order.some((oldIdx, newIdx) => oldIdx !== newIdx)
    const body = bodyRef.current
    if (changed) {
      // 让下方条目列表平滑过渡到新顺序
      if (body) {
        const oldTops = [...body.querySelectorAll('.item-block')].map((n) => n.getBoundingClientRect().top)
        const flipMap = new Map()
        order.forEach((oldIdx, newIdx) => flipMap.set(newIdx, oldTops[oldIdx]))
        itemFlipRef.current = flipMap
      }
      onSortItems(module.id, order)
    }
    closeSort()
  }

  return (
    <div
      data-flip-id={module.id}
      className={`module-card ${!module.visible ? 'is-hidden' : ''} ${dragId === module.id ? 'is-dragging' : ''} ${overId === module.id ? 'is-drag-over' : ''} ${sortOpen ? 'is-sort-open' : ''}`}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
      onDragEnter={() => onDragEnter(module.id)}
      onDrop={(e) => onDrop(e, module.id)}
    >
      <div className="module-header">
        {pinned ? (
          <span className="drag-handle is-locked" title="此模板中基本信息固定在顶部/侧栏，不可拖动">
            <GripVertical size={16} />
          </span>
        ) : (
          <span
            className="drag-handle"
            draggable
            onDragStart={(e) => onDragStart(e, module.id)}
            onDragEnd={onDragEnd}
            title="拖拽调整模块顺序"
          >
            <GripVertical size={16} />
          </span>
        )}
        <span className="module-icon-wrap"><ModuleIcon type={module.type} size={15} /></span>
        <input
          className="module-title-input"
          value={module.title}
          onChange={(e) => onUpdate(module.id, { title: e.target.value })}
          aria-label="模块标题"
        />
        <div className="module-header-actions">
          {!pinned && (
            <>
              <button
                className="icon-btn tiny"
                disabled={index === 0}
                onClick={() => onMoveModule(module.id, -1)}
                title="上移模块"
              ><ArrowUp size={13} /></button>
              <button
                className="icon-btn tiny"
                disabled={index === total - 1}
                onClick={() => onMoveModule(module.id, 1)}
                title="下移模块"
              ><ArrowDown size={13} /></button>
            </>
          )}
          <button
            className={`icon-btn ${!module.visible ? 'muted' : ''}`}
            onClick={() => onUpdate(module.id, { visible: !module.visible })}
            title={module.visible ? '在简历中隐藏此模块' : '在简历中显示此模块'}
          >
            {module.visible ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
          {!isSingle && module.items.length > 1 && (
            <button
              ref={sortBtnRef}
              className={`icon-btn sort-toggle-btn ${sortOpen ? 'is-active' : ''}`}
              onMouseEnter={hoverOpenSort}
              onMouseLeave={hoverLeaveSort}
              onClick={() => (sortOpen ? closeSort() : openSort())}
              title="鼠标悬停或点击，调整条目顺序"
              aria-label="调整条目顺序"
            >
              <ArrowDownUp size={15} />
            </button>
          )}
          {!['basic', 'summary'].includes(module.type) && (
            <button
              className="icon-btn danger-hover"
              onClick={() => onDeleteModule(module.id)}
              title="删除模块"
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            className="icon-btn"
            onClick={() => {
              closeSort()
              setCollapsed((v) => !v)
            }}
            title={collapsed ? '展开模块' : '收起模块'}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {sortOpen && (
        <div
          className={`item-sort-pop ${sortUp ? 'is-up' : ''}`}
          ref={sortPopRef}
          onMouseEnter={hoverKeepSort}
          onMouseLeave={hoverLeaveSort}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="item-sort-head">
            <span>{module.title}排序</span>
            <button className="icon-btn tiny" onClick={closeSort} title="关闭（不保存）">
              <X size={12} />
            </button>
          </div>
          <div
            className="item-sort-list"
            ref={sortListRef}
            onDragOver={(e) => {
              if (sortDragRef.current === null) return
              e.preventDefault()
              e.stopPropagation()
              e.dataTransfer.dropEffect = 'move'
              updateSortDropAt(e)
            }}
            onDrop={onSortDrop}
          >
            {draftOrder.map((origIdx, pos) => {
              const item = module.items[origIdx]
              if (!item) return null
              return (
                <div
                  key={sortKeys[origIdx]}
                  data-sort-id={sortKeys[origIdx]}
                  className={`item-sort-row ${sortDrag === pos ? 'is-dragging' : ''} ${sortDropAt === pos ? 'is-drop-before' : ''} ${sortDropAt === draftOrder.length && pos === draftOrder.length - 1 ? 'is-drop-after' : ''}`}
                  draggable
                  onDragStart={(e) => onSortDragStart(e, pos)}
                  onDragEnd={endSortDrag}
                  title="按住拖动调整顺序"
                >
                  <span className="item-sort-grip"><GripVertical size={14} /></span>
                  <span className="item-sort-index">{pos + 1}</span>
                  <span className="item-sort-label">{itemSortLabel(item, origIdx)}</span>
                </div>
              )
            })}
          </div>
          <div className="item-sort-foot">
            <span className="item-sort-hint">拖动条目调整顺序，点击保存后生效</span>
            <div className="item-sort-actions">
              <button className="sort-cancel-btn" onClick={closeSort}>取消</button>
              <button className="sort-save-btn" onClick={saveSort}><Check size={12} /> 保存</button>
            </div>
          </div>
        </div>
      )}

      {!collapsed && (
        <div
          className="module-body"
          ref={bodyRef}
          onDragOver={(e) => {
            if (itemDragRef.current === null) return
            e.preventDefault()
            e.stopPropagation()
            e.dataTransfer.dropEffect = 'move'
            updateItemDropAt(e)
          }}
          onDrop={onItemDrop}
        >
          {module.items.map((item, itemIndex) => {
            const schema = itemSchemaFor(module.type, item)
            const open = schemaOpen === itemIndex
            const canDragItem = !isSingle && module.items.length > 1
            return (
              <div
                className={`item-block ${dragItem === itemIndex ? 'is-dragging' : ''} ${itemDropAt === itemIndex ? 'is-drop-before' : ''} ${itemDropAt === module.items.length && itemIndex === module.items.length - 1 ? 'is-drop-after' : ''}`}
                key={itemIndex}
              >
                <div className="item-block-head">
                  {canDragItem ? (
                    <span
                      className="item-drag-handle"
                      draggable
                      onDragStart={(e) => onItemDragStart(e, itemIndex)}
                      onDragEnd={endItemDrag}
                      title="按住拖动调整条目顺序"
                    >
                      <GripVertical size={13} />
                    </span>
                  ) : null}
                  <span className="item-badge">
                    {isSingle ? '内容' : `${itemIndex + 1}`}
                  </span>
                  <span className="item-summary">
                    {Object.entries(item)
                      .filter(([k]) => k !== 'schema')
                      .map(([, v]) => {
                        if (Array.isArray(v)) return v.join('、')
                        return typeof v === 'string' ? htmlToPlain(v).split('\n')[0] : ''
                      })
                      .find(Boolean) || '未填写内容'}
                  </span>
                  <div className="item-actions">
                    {module.type !== 'basic' && (
                      <button
                        className={`schema-toggle-btn ${open ? 'is-active' : ''}`}
                        onClick={() => setSchemaOpen(open ? null : itemIndex)}
                        title="自定义本条目的字段与输入方式"
                      >
                        <SlidersHorizontal size={12} /> 字段配置
                      </button>
                    )}
                    {!isSingle && (
                      <>
                        <button
                          className="icon-btn tiny"
                          disabled={itemIndex === 0}
                          onClick={() => onMoveItem(module.id, itemIndex, -1)}
                          title="上移"
                        ><ArrowUp size={13} /></button>
                        <button
                          className="icon-btn tiny"
                          disabled={itemIndex === module.items.length - 1}
                          onClick={() => onMoveItem(module.id, itemIndex, 1)}
                          title="下移"
                        ><ArrowDown size={13} /></button>
                        <button
                          className="icon-btn tiny danger-hover"
                          onClick={() => onDeleteItem(module.id, itemIndex)}
                          title="删除此条"
                        ><Trash2 size={13} /></button>
                      </>
                    )}
                  </div>
                </div>
                {open && module.type !== 'basic' && (
                  <ItemSchemaPanel
                    schema={schema}
                    onChange={(next) => onSchemaChange(module.id, itemIndex, next)}
                    onReset={() => onResetSchema(module.id, itemIndex)}
                    onClose={() => setSchemaOpen(null)}
                  />
                )}
                <div className="field-grid">
                  {schema.map((field) => (
                    <Field
                      key={field.key}
                      field={field}
                      value={item[field.key]}
                      onChange={(val) => onUpdateItem(module.id, itemIndex, field.key, val)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
          {!isSingle && (
            <button className="add-item-btn" onClick={() => onAddItem(module.id)}>
              <Plus size={14} /> 添加{meta.title.replace('经历', '').replace('特长', '').replace('荣誉', '')}条目
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function EditorPanel({
  resume, onModulesChange, onSettingsChange, onPresetsChange, onToast,
}) {
  const [tab, setTab] = useState(() => {
    const initial = new URLSearchParams(window.location.search).get('tab')
    return initial === 'style' || initial === 'custom' ? initial : 'content'
  })
  const [dragId, setDragId] = useState(null)
  const [overId, setOverId] = useState(null)
  const [dropIndicator, setDropIndicator] = useState(null)
  const listRef = useRef(null)
  const dragIdRef = useRef(null)
  const [addMenuOpen, setAddMenuOpen] = useState(false)

  const modules = resume.modules
  useFlipReorder(listRef, modules.map((m) => m.id).join(','))
  const settings = resume.settings || {}
  const basicPinned = settings.template === 'sidebar' ||
    (settings.template === 'custom' && settings.customLayout?.columns === 2)

  const patchModule = (id, patch) =>
    onModulesChange(modules.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  const patchItem = (moduleId, itemIndex, key, value) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      const items = m.items.map((it, i) => (i === itemIndex ? { ...it, [key]: value } : it))
      return { ...m, items }
    }))

  const addItem = (moduleId) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      return { ...m, items: [...m.items, createEmptyItem(m.type)] }
    }))

  const deleteItem = (moduleId, itemIndex) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      const items = m.items.length > 1
        ? m.items.filter((_, i) => i !== itemIndex)
        : [createEmptyItem(m.type)]
      return { ...m, items }
    }))

  const moveItem = (moduleId, itemIndex, delta) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      const target = itemIndex + delta
      if (target < 0 || target >= m.items.length) return m
      const items = [...m.items]
      const [moved] = items.splice(itemIndex, 1)
      items.splice(target, 0, moved)
      return { ...m, items }
    }))

  const reorderItems = (moduleId, from, to) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      if (from === to || from < 0 || to < 0 || from >= m.items.length || to >= m.items.length) return m
      const items = [...m.items]
      const [moved] = items.splice(from, 1)
      items.splice(to, 0, moved)
      return { ...m, items }
    }))

  // 按排序弹层保存的索引顺序重排条目
  const sortItems = (moduleId, order) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      if (!Array.isArray(order) || order.length !== m.items.length) return m
      const items = order.map((i) => m.items[i]).filter(Boolean)
      if (items.length !== m.items.length) return m
      return { ...m, items }
    }))

  const convertValue = (oldField, newField, raw) => {
    if (oldField && oldField.type === newField.type) return raw
    const plain = htmlToPlain(Array.isArray(raw) ? raw.join('、') : (raw ?? ''))
    if (newField.type === 'richtext') return plain ? toRichHtml(plain, { list: Boolean(newField.list) }) : ''
    if (newField.type === 'tags') return normalizeTags(plain)
    return plain.replace(/\n+/g, ' · ')
  }

  const applySchema = (moduleId, itemIndex, nextSchema) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      const prevSchema = itemSchemaFor(m.type, m.items[itemIndex])
      const prevByKey = new Map(prevSchema.map((f) => [f.key, f]))
      const nextByKey = new Map(nextSchema.map((f) => [f.key, f]))
      const items = m.items.map((it, i) => {
        if (i !== itemIndex) return it
        const next = { ...it, schema: nextSchema }
        for (const k of Object.keys(it)) {
          if (k !== 'schema' && !nextByKey.has(k)) delete next[k]
        }
        for (const f of nextSchema) {
          const prev = prevByKey.get(f.key)
          if (!prev) next[f.key] = f.type === 'tags' ? [] : ''
          else if (prev.type !== f.type) next[f.key] = convertValue(prev, f, it[f.key])
        }
        return next
      })
      return { ...m, items }
    }))

  const resetSchema = (moduleId, itemIndex) =>
    onModulesChange(modules.map((m) => {
      if (m.id !== moduleId) return m
      const def = defaultSchemaFor(m.type)
      const prevByKey = new Map(itemSchemaFor(m.type, m.items[itemIndex]).map((f) => [f.key, f]))
      const items = m.items.map((it, i) => {
        if (i !== itemIndex) return it
        const next = { ...it }
        delete next.schema
        for (const f of def) {
          const prev = prevByKey.get(f.key)
          if (prev && prev.type !== f.type) next[f.key] = convertValue(prev, f, it[f.key])
          else if (next[f.key] === undefined) next[f.key] = f.type === 'tags' ? [] : ''
        }
        return next
      })
      return { ...m, items }
    }))

  const deleteModule = (id) =>
    onModulesChange(modules.filter((m) => m.id !== id))

  const addModule = (type) => {
    const meta = MODULE_META[type]
    const newModule = {
      id: nextId('mod'),
      type,
      title: type === 'custom' ? '自定义模块' : meta.title,
      visible: true,
      items: [createEmptyItem(type)],
    }
    onModulesChange([...modules, newModule])
    setAddMenuOpen(false)
  }

  const moveModule = (id, delta) => {
    const from = modules.findIndex((m) => m.id === id)
    const to = from + delta
    if (from === -1 || to < 0 || to >= modules.length) return
    const next = [...modules]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onModulesChange(next)
  }

  const onDragStart = (e, id) => {
    dragIdRef.current = id
    setDragId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }
  const onDragEnter = (id) => {
    if ((dragIdRef.current || dragId) && dragId !== id) setOverId(id)
  }
  const onDragEnd = () => {
    dragIdRef.current = null
    setDragId(null)
    setOverId(null)
    setDropIndicator(null)
  }
  const updateDropIndicator = (e) => {
    const container = listRef.current
    if (!container) return
    const cards = [...container.querySelectorAll('.module-card')]
    const containerTop = container.getBoundingClientRect().top
    let top = null
    let insertAt = cards.length
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) {
        top = rect.top - containerTop - 4
        insertAt = i
        break
      }
    }
    if (top === null && cards.length) {
      const last = cards[cards.length - 1].getBoundingClientRect()
      top = last.bottom - containerTop + 2
    }
    setDropIndicator({ top, insertAt })
  }
  const onDrop = (e, targetId) => {
    e.preventDefault()
    const sourceId = e.dataTransfer.getData('text/plain') || dragIdRef.current || dragId
    const basic = modules.find((m) => m.type === 'basic')
    if (!sourceId || (basicPinned && sourceId === basic?.id)) { onDragEnd(); return }
    const from = modules.findIndex((m) => m.id === sourceId)
    if (from === -1) { onDragEnd(); return }
    let insertAt = dropIndicator?.insertAt
    if (insertAt === undefined) {
      const to = modules.findIndex((m) => m.id === targetId)
      insertAt = to === -1 ? from : to
    }
    let to = insertAt > from ? insertAt - 1 : insertAt
    if (to === from) { onDragEnd(); return }
    const next = [...modules]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onModulesChange(next)
    onDragEnd()
  }

  return (
    <aside className="editor-panel no-print">
      <div className="editor-tabs">
        <button className={`editor-tab ${tab === 'content' ? 'active' : ''}`} onClick={() => setTab('content')}>
          <ListChecks size={15} /> 简历内容
        </button>
        <button className={`editor-tab ${tab === 'style' ? 'active' : ''}`} onClick={() => setTab('style')}>
          <Palette size={15} /> 模板样式
        </button>
        <button className={`editor-tab ${tab === 'custom' ? 'active' : ''}`} onClick={() => setTab('custom')}>
          <WandSparkles size={15} /> 自定义模板
        </button>
      </div>

      <div className="editor-scroll">
        {tab === 'custom' ? (
          <CustomTemplatePanel
            resume={resume}
            onSettingsChange={onSettingsChange}
            onModulesChange={onModulesChange}
            onPresetsChange={onPresetsChange}
            onToast={onToast}
          />
        ) : tab === 'style' ? (
          <StylePanel settings={resume.settings} onChange={onSettingsChange} onOpenBuilder={() => setTab('custom')} />
        ) : (
          <div
            className="module-list"
            ref={listRef}
            onDragOver={(e) => { if (dragIdRef.current || dragId) { e.preventDefault(); updateDropIndicator(e) } }}
          >
            <div className="editor-tip">
              {basicPinned
                ? '拖拽手柄或使用 ↑↓ 按钮调整模块顺序；条目左侧手柄可拖动排序，也可把鼠标移到模块右上角的排序按钮上，在弹出框中拖动并保存；此模板中「基本信息」固定显示在侧栏/顶部'
                : '拖拽手柄或使用 ↑↓ 按钮调整模块与条目顺序，也可把鼠标移到模块右上角的排序按钮上，在弹出框中拖动并保存；顺序实时同步到右侧预览，点击眼睛图标可控制显隐'}
            </div>
            <div className={`drop-indicator ${dropIndicator ? 'is-visible' : ''}`} style={dropIndicator ? { top: dropIndicator.top } : undefined} />
            {modules.map((m, index) => (
              <ModuleCard
                key={m.id}
                module={m}
                index={index}
                total={modules.length}
                dragId={dragId}
                overId={overId}
                basicPinned={basicPinned}
                onDragStart={onDragStart}
                onDragEnter={onDragEnter}
                onDragEnd={onDragEnd}
                onDrop={onDrop}
                onMoveModule={moveModule}
                onUpdate={patchModule}
                onAddItem={addItem}
                onUpdateItem={patchItem}
                onDeleteItem={deleteItem}
                onMoveItem={moveItem}
                onReorderItems={reorderItems}
                onSortItems={sortItems}
                onDeleteModule={deleteModule}
                onSchemaChange={applySchema}
                onResetSchema={resetSchema}
              />
            ))}

            <div className="add-module-wrap">
              <button className="add-module-btn" onClick={() => setAddMenuOpen((v) => !v)}>
                <Plus size={15} /> 添加模块
              </button>
              {addMenuOpen && (
                <div className="add-module-menu">
                  <div className="add-module-menu-head">
                    <span>选择要添加的模块</span>
                    <button className="icon-btn tiny" onClick={() => setAddMenuOpen(false)}><X size={13} /></button>
                  </div>
                  {Object.entries(MODULE_META).map(([type, meta]) => {
                    const exists = modules.some((m) => m.type === type)
                    const disabled = meta.single && exists
                    return (
                      <button
                        key={type}
                        className="add-module-option"
                        disabled={disabled}
                        onClick={() => addModule(type)}
                      >
                        <ModuleIcon type={type} size={15} />
                        <span>{meta.title}</span>
                        {disabled && <small>已添加</small>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
