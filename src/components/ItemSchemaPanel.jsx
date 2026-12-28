import { useRef, useState } from 'react'
import { GripVertical, Plus, Trash2, X, ArrowUp, ArrowDown, RotateCcw, Check } from 'lucide-react'
import { FIELD_TYPES } from '../data/resumeData'
import { useFlipReorder } from '../utils/useFlipReorder'

export default function ItemSchemaPanel({ schema, onChange, onReset, onClose }) {
  const [dragKey, setDragKey] = useState(null)
  const [dropAt, setDropAt] = useState(null)
  const dragKeyRef = useRef(null)
  const rowsRef = useRef(null)
  const orderKey = schema.map((f) => f.key).join('|')
  useFlipReorder(rowsRef, orderKey)

  const updateField = (index, patch) => {
    const next = schema.map((f, i) => (i === index ? { ...f, ...patch } : f))
    onChange(next)
  }

  const moveField = (index, delta) => {
    const target = index + delta
    if (target < 0 || target >= schema.length) return
    const next = [...schema]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    onChange(next)
  }

  const removeField = (index) => {
    if (schema.length <= 1) return
    onChange(schema.filter((_, i) => i !== index))
  }

  const addField = () => {
    const n = Date.now().toString(36).slice(-4)
    onChange([
      ...schema,
      {
        key: `cf_${n}_${Math.random().toString(36).slice(2, 5)}`,
        label: '自定义字段',
        placeholder: '请输入内容',
        type: 'text',
        list: false,
        options: [],
        span: 2,
        builtin: false,
      },
    ])
  }

  // ---- 字段拖拽排序 ----
  const onDragStart = (e, key) => {
    dragKeyRef.current = key
    setDragKey(key)
    setDropAt(null)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', key)
    e.stopPropagation()
  }

  const endDrag = () => {
    dragKeyRef.current = null
    setDragKey(null)
    setDropAt(null)
  }

  const updateDropAt = (e) => {
    const container = rowsRef.current
    if (!container || !dragKeyRef.current) return
    const rows = [...container.querySelectorAll('[data-flip-id]')]
    let at = rows.length
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) {
        at = i
        break
      }
    }
    setDropAt((prev) => (prev === at ? prev : at))
  }

  const onDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const key = dragKeyRef.current || e.dataTransfer.getData('text/plain')
    const from = schema.findIndex((f) => f.key === key)
    const at = dropAt
    endDrag()
    if (from === -1 || at == null) return
    const to = at > from ? at - 1 : at
    if (to === from || to < 0 || to >= schema.length) return
    const next = [...schema]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
  }

  return (
    <div className="schema-panel">
      <div className="schema-panel-head">
        <span>自定义本条目的字段与输入方式</span>
        <div className="schema-panel-actions">
          <button className="schema-reset-btn" onClick={onReset} title="恢复该条目的默认字段">
            <RotateCcw size={12} /> 恢复默认
          </button>
          <button className="icon-btn tiny" onClick={onClose} title="收起字段配置"><X size={13} /></button>
        </div>
      </div>

      <div
        className="schema-rows"
        ref={rowsRef}
        onDragOver={(e) => {
          if (!dragKeyRef.current) return
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = 'move'
          updateDropAt(e)
        }}
        onDrop={onDrop}
      >
        {schema.map((field, i) => (
          <div
            className={`schema-row-wrap ${dragKey === field.key ? 'is-dragging' : ''} ${dropAt === i ? 'is-drop-before' : ''} ${dropAt === schema.length && i === schema.length - 1 ? 'is-drop-after' : ''}`}
            key={field.key}
            data-flip-id={field.key}
          >
            <div className="schema-row">
              <span
                className="schema-grip"
                draggable
                onDragStart={(e) => onDragStart(e, field.key)}
                onDragEnd={endDrag}
                title="按住拖动调整字段顺序"
              >
                <GripVertical size={13} />
              </span>
              <input
                className="schema-label-input"
                value={field.label}
                onChange={(e) => updateField(i, { label: e.target.value })}
                placeholder="字段名称"
                aria-label="字段名称"
              />
              <select
                className="schema-type-select"
                value={field.type}
                onChange={(e) => {
                  const type = e.target.value
                  updateField(i, {
                    type,
                    list: type === 'richtext' ? Boolean(field.list) : false,
                    options: type === 'select' && !field.options.length ? ['选项一', '选项二'] : field.options,
                  })
                }}
                aria-label="输入方式"
              >
                {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <div className="schema-row-btns">
                <button className="icon-btn tiny" disabled={i === 0} onClick={() => moveField(i, -1)} title="字段上移"><ArrowUp size={12} /></button>
                <button className="icon-btn tiny" disabled={i === schema.length - 1} onClick={() => moveField(i, 1)} title="字段下移"><ArrowDown size={12} /></button>
                <button className="icon-btn tiny danger-hover" disabled={schema.length <= 1} onClick={() => removeField(i)} title="移除字段"><Trash2 size={12} /></button>
              </div>
            </div>
            <div className="schema-extra">
              <label className="schema-check">
                <input
                  type="checkbox"
                  checked={field.span === 2}
                  onChange={(e) => updateField(i, { span: e.target.checked ? 2 : 1 })}
                /> 占整行
              </label>
              {field.type === 'richtext' && (
                <label className="schema-check">
                  <input
                    type="checkbox"
                    checked={Boolean(field.list)}
                    onChange={(e) => updateField(i, { list: e.target.checked })}
                  /> 按行分点展示
                </label>
              )}
              {field.type === 'select' && (
                <input
                  className="schema-options-input"
                  value={(field.options || []).join('、')}
                  onChange={(e) => updateField(i, {
                    options: e.target.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean).slice(0, 20),
                  })}
                  placeholder="下拉选项，用逗号或顿号分隔"
                  aria-label="下拉选项"
                />
              )}
              {!field.builtin && <span className="schema-custom-tag">自定义</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="schema-footer">
        <button className="add-field-btn" onClick={addField}><Plus size={13} /> 新增字段</button>
        <div className="schema-footer-right">
          <span className="schema-hint">拖动左侧手柄可调整字段顺序</span>
          <button className="schema-save-btn" onClick={onClose} title="保存并收起字段配置">
            <Check size={13} /> 保存
          </button>
        </div>
      </div>
    </div>
  )
}
