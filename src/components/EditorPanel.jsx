import { useRef, useState } from 'react'
import {
  GripVertical, Eye, EyeOff, ChevronDown, ChevronUp, Plus, Trash2,
  ArrowUp, ArrowDown, Palette, ListChecks, X, WandSparkles,
} from 'lucide-react'
import { MODULE_META, RICH_FIELDS, createEmptyItem } from '../data/resumeData'
import { htmlToPlain } from '../utils/richText'
import ModuleIcon from './ModuleIcon'
import StylePanel from './StylePanel'
import CustomTemplatePanel from './CustomTemplatePanel'
import RichTextEditor from './RichTextEditor'

let uid = 0
const nextId = (prefix) => `${prefix}_${Date.now()}_${++uid}`

function Field({ field, moduleType, value, onChange }) {
  const common = {
    className: 'field-input',
    value: value ?? '',
    placeholder: field.placeholder,
    onChange: (e) => onChange(e.target.value),
  }
  const richList = RICH_FIELDS[moduleType]?.[field.key]
  const Tag = richList !== undefined ? 'div' : 'label'

  return (
    <Tag className={`field field-span-${field.span || 1}`}>
      <span className="field-label">
        {field.label}
        {richList !== undefined && <em className="field-rich-badge">富文本</em>}
      </span>
      {richList !== undefined ? (
        <RichTextEditor
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          list={richList}
          ariaLabel={`${field.label}（富文本）`}
        />
      ) : field.type === 'textarea' ? (
        <textarea {...common} rows={3} />
      ) : field.type === 'select' ? (
        <select {...common}>
          <option value="">请选择</option>
          {field.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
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
}) {
  const [collapsed, setCollapsed] = useState(false)
  const meta = MODULE_META[module.type]
  const isSingle = Boolean(meta.single)
  const pinned = basicPinned && module.type === 'basic'

  return (
    <div
      className={`module-card ${!module.visible ? 'is-hidden' : ''} ${dragId === module.id ? 'is-dragging' : ''} ${overId === module.id ? 'is-drag-over' : ''}`}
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
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? '展开模块' : '收起模块'}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="module-body">
          {module.items.map((item, itemIndex) => (
            <div className="item-block" key={itemIndex}>
              <div className="item-block-head">
                <span className="item-badge">
                  {isSingle ? '内容' : `${itemIndex + 1}`}
                </span>
                <span className="item-summary">
                  {Object.values(item)
                    .map((v) => (typeof v === 'string' ? htmlToPlain(v).split('\n')[0] : ''))
                    .find(Boolean) || '未填写内容'}
                </span>
                {!isSingle && (
                  <div className="item-actions">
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
                  </div>
                )}
              </div>
              <div className="field-grid">
                {meta.fields.map((field) => (
                  <Field
                    key={field.key}
                    field={field}
                    moduleType={module.type}
                    value={item[field.key]}
                    onChange={(val) => onUpdateItem(module.id, itemIndex, field.key, val)}
                  />
                ))}
              </div>
            </div>
          ))}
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
  const dragIdRef = useRef(null)
  const [addMenuOpen, setAddMenuOpen] = useState(false)

  const modules = resume.modules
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
  }
  const onDrop = (e, targetId) => {
    e.preventDefault()
    const sourceId = e.dataTransfer.getData('text/plain') || dragIdRef.current || dragId
    if (!sourceId || sourceId === targetId) { onDragEnd(); return }
    if (sourceId === modules.find((m) => m.type === 'basic')?.id && basicPinned) {
      onDragEnd()
      return
    }
    const from = modules.findIndex((m) => m.id === sourceId)
    const to = modules.findIndex((m) => m.id === targetId)
    if (from === -1 || to === -1) { onDragEnd(); return }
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
          <div className="module-list">
            <div className="editor-tip">
              {basicPinned
                ? '拖拽手柄或使用 ↑↓ 按钮调整模块顺序；此模板中「基本信息」固定显示在侧栏/顶部'
                : '拖拽手柄或使用 ↑↓ 按钮调整模块顺序，顺序将实时同步到右侧预览；点击眼睛图标可控制显隐'}
            </div>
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
                onDeleteModule={deleteModule}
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
