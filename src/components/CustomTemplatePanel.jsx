import { useRef, useState } from 'react'
import {
  Columns2, Square, GripVertical, Eye, ArrowUp, ArrowDown, Plus,
  Trash2, Copy, Check, RotateCcw, Code2, BookmarkPlus, Sparkles, X,
} from 'lucide-react'
import { CUSTOM_STYLE_OPTIONS, DEFAULT_CUSTOM_LAYOUT, TEMPLATES, MODULE_META } from '../data/resumeData'
import { useFlipReorder } from '../utils/useFlipReorder'
import ModuleIcon from './ModuleIcon'

let uid = 0
const newId = (prefix) => `${prefix}_${Date.now()}_${++uid}`

function OptionGrid({ label, options, value, onChange, columns = 3 }) {
  return (
    <div className="cust-field">
      <div className="cust-label">{label}</div>
      <div className={`cust-options cust-options--${columns}`}>
        {options.map((opt) => (
          <button
            key={opt.id}
            className={`cust-option ${value === opt.id ? 'active' : ''}`}
            onClick={() => onChange(opt.id)}
          >
            {opt.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function SliderRow({ label, value, min, max, step = 1, unit = 'px', onChange }) {
  return (
    <label className="cust-slider-row">
      <span className="cust-slider-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="cust-slider-value">{value}{unit}</span>
    </label>
  )
}

function ZoneChip({ module, zoneKey, dragging, onMove, onHide, onDragStart, onDragEnd }) {
  return (
    <div
      data-flip-id={module.id}
      className={`zone-chip ${dragging ? 'is-dragging' : ''}`}
      draggable
      onDragStart={(e) => onDragStart(e, module.id)}
      onDragEnd={onDragEnd}
    >
      <GripVertical size={13} className="zone-chip-grip" />
      <ModuleIcon type={module.type} size={13} />
      <span className="zone-chip-title">{module.title}</span>
      <div className="zone-chip-actions">
        <button className="icon-btn tiny" onClick={() => onMove(module.id, zoneKey, -1)} title="栏内上移"><ArrowUp size={12} /></button>
        <button className="icon-btn tiny" onClick={() => onMove(module.id, zoneKey, 1)} title="栏内下移"><ArrowDown size={12} /></button>
        <button className="icon-btn tiny danger-hover" onClick={() => onHide(module.id)} title="从版式中移除（可恢复）"><X size={12} /></button>
      </div>
    </div>
  )
}

export default function CustomTemplatePanel({
  resume, onSettingsChange, onModulesChange, onPresetsChange, onToast,
}) {
  const { settings, modules, stylePresets = [] } = resume
  const layout = { ...DEFAULT_CUSTOM_LAYOUT, ...(settings.customLayout || {}) }
  const isCustom = settings.template === 'custom'
  const [dragId, setDragId] = useState(null)
  const dragIdRef = useRef(null)
  const [dragOverZone, setDragOverZone] = useState(null)
  const [presetName, setPresetName] = useState('')
  const [cssOpen, setCssOpen] = useState(false)

  const patchLayout = (patch) =>
    onSettingsChange({ ...settings, customLayout: { ...layout, ...patch } })

  const resetLayout = () => {
    onSettingsChange({ ...settings, customLayout: { ...DEFAULT_CUSTOM_LAYOUT, placements: {} } })
    onToast('已恢复默认自定义版式参数')
  }

  const enableCustom = () => {
    onSettingsChange({ ...settings, template: 'custom' })
    onToast('已启用自定义模板')
  }

  const twoColumns = layout.columns === 2
  const sideKey = layout.columnOrder?.[0] === 'right' ? 'right' : 'left'
  const sideLabel = (sideKey === 'left' ? '左' : '右') + '侧栏'
  const mainLabel = (sideKey === 'left' ? '右' : '左') + '主栏'

  const placementKey = (m) => (layout.headerStyle === 'sidebar' && m.type === 'basic'
    ? sideKey
    : layout.placements[m.id] || layout.placements[m.type] || (m.type === 'basic' ? 'left' : 'right'))

  const assignZone = (moduleId, zoneKey) => {
    patchLayout({ placements: { ...layout.placements, [moduleId]: zoneKey } })
  }

  const moveInZone = (moduleId, zoneKey, delta) => {
    const inZone = modules.filter((m) => m.visible && placementKey(m) === zoneKey)
    const idx = inZone.findIndex((m) => m.id === moduleId)
    const target = idx + delta
    if (idx === -1 || target < 0 || target >= inZone.length) return
    const swapWith = inZone[target]
    const i1 = modules.findIndex((m) => m.id === moduleId)
    const i2 = modules.findIndex((m) => m.id === swapWith.id)
    const next = [...modules]
    ;[next[i1], next[i2]] = [next[i2], next[i1]]
    onModulesChange(next)
  }

  const moveSingle = (moduleId, delta) => {
    const visibleList = modules.filter((m) => m.visible)
    const idx = visibleList.findIndex((m) => m.id === moduleId)
    const target = idx + delta
    if (idx === -1 || target < 0 || target >= visibleList.length) return
    const swapWith = visibleList[target]
    const i1 = modules.findIndex((m) => m.id === moduleId)
    const i2 = modules.findIndex((m) => m.id === swapWith.id)
    const next = [...modules]
    ;[next[i1], next[i2]] = [next[i2], next[i1]]
    onModulesChange(next)
  }

  const toggleVisible = (moduleId) => {
    onModulesChange(modules.map((m) => (m.id === moduleId ? { ...m, visible: !m.visible } : m)))
  }

  const addCustomSection = () => {
    const meta = MODULE_META.custom
    const entry = Object.fromEntries(meta.fields.map((f) => [f.key, '']))
    const newModule = {
      id: newId('mod'),
      type: 'custom',
      title: '自定义分区',
      visible: true,
      items: [entry],
    }
    onModulesChange([...modules, newModule])
    onToast('已新增内容分区，可在「简历内容」中填写')
  }

  const zoneAreaRef = useRef(null)
  const flipKey = modules.map((m) => `${m.id}:${m.visible ? '1' : '0'}:${placementKey(m)}`).join('|')
  useFlipReorder(zoneAreaRef, flipKey)

  const dragStart = (e, id) => {
    dragIdRef.current = id
    setDragId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }
  const dragEnd = () => {
    dragIdRef.current = null
    setDragId(null)
    setDragOverZone(null)
  }

  const renderZone = (zoneKey, label) => {
    const zoneModules = modules.filter((m) => m.visible && placementKey(m) === zoneKey &&
      (layout.headerStyle === 'none' || m.type !== 'basic'))
    return (
      <div
        className={`zone-drop ${dragOverZone === zoneKey ? 'is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverZone(zoneKey) }}
        onDragLeave={() => setDragOverZone(null)}
        onDrop={(e) => {
          e.preventDefault()
          const sourceId = e.dataTransfer.getData('text/plain') || dragIdRef.current || dragId
          if (sourceId) assignZone(sourceId, zoneKey)
          dragEnd()
        }}
      >
        <div className="zone-drop-head">
          <span>{label}</span>
          <small>{zoneModules.length} 个分区</small>
        </div>
        {zoneModules.map((m) => (
          <ZoneChip
            key={m.id}
            module={m}
            zoneKey={zoneKey}
            dragging={dragId === m.id}
            onMove={moveInZone}
            onHide={toggleVisible}
            onDragStart={dragStart}
            onDragEnd={dragEnd}
          />
        ))}
        {zoneModules.length === 0 && <div className="zone-empty">拖拽分区到此处</div>}
      </div>
    )
  }

  const savePreset = () => {
    const name = presetName.trim() || `我的样式 ${stylePresets.length + 1}`
    const preset = {
      id: newId('preset'),
      name,
      createdAt: Date.now(),
      settings: JSON.parse(JSON.stringify(settings)),
    }
    onPresetsChange([preset, ...stylePresets])
    setPresetName('')
    onToast(`已保存样式方案「${name}」`)
  }

  const applyPreset = (preset) => {
    onSettingsChange({
      ...JSON.parse(JSON.stringify(preset.settings)),
      customLayout: { ...DEFAULT_CUSTOM_LAYOUT, ...(preset.settings.customLayout || {}) },
    })
    onToast(`已应用样式方案「${preset.name}」`)
  }

  const duplicatePreset = (preset) => {
    onPresetsChange([
      { ...preset, id: newId('preset'), name: `${preset.name} 副本`, createdAt: Date.now() },
      ...stylePresets,
    ])
  }

  const deletePreset = (id) => {
    onPresetsChange(stylePresets.filter((p) => p.id !== id))
  }

  const hiddenModules = modules.filter((m) => !m.visible)

  return (
    <div className="custom-panel">
      <div className={`cust-banner ${isCustom ? 'is-active' : ''}`}>
        <div className="cust-banner-title">
          <Sparkles size={15} />
          <span>{isCustom ? '自定义模板已启用' : '自定义模板未启用'}</span>
        </div>
        <p>
          {isCustom
            ? '自由编排栏数、栏位顺序与内容分区，参数调整实时生效。'
            : '可先配置下方版式，点击启用后右侧预览即刻切换。'}
        </p>
        <div className="cust-banner-actions">
          {!isCustom && <button className="cust-mini-btn primary" onClick={enableCustom}><Check size={13} /> 启用自定义模板</button>}
          {isCustom && <button className="cust-mini-btn" onClick={() => onSettingsChange({ ...settings, template: 'classic' })}>切回预设模板</button>}
          <button className="cust-mini-btn" onClick={resetLayout}><RotateCcw size={12} /> 恢复默认参数</button>
        </div>
      </div>

      <section className="cust-section">
        <div className="cust-section-head"><Columns2 size={14} /><span>版式结构</span></div>
        <OptionGrid label="栏数" options={[{ id: 1, name: '单栏' }, { id: 2, name: '双栏' }]} value={layout.columns} onChange={(v) => patchLayout({ columns: v })} columns={2} />
        {twoColumns && (
          <>
            <OptionGrid
              label="侧栏位置"
              options={[{ id: 'left', name: '左侧栏' }, { id: 'right', name: '右侧栏' }]}
              value={sideKey}
              onChange={(v) => patchLayout({ columnOrder: [v, v === 'left' ? 'right' : 'left'] })}
              columns={2}
            />
            <OptionGrid label="侧栏底色" options={CUSTOM_STYLE_OPTIONS.sidebarBg} value={layout.sidebarBg} onChange={(v) => patchLayout({ sidebarBg: v })} columns={4} />
            <SliderRow label="侧栏宽度" value={layout.sidebarWidth} min={160} max={320} step={4} onChange={(v) => patchLayout({ sidebarWidth: v })} />
            <SliderRow label="栏间距" value={layout.columnGap} min={0} max={48} step={2} onChange={(v) => patchLayout({ columnGap: v })} />
          </>
        )}
      </section>

      <section className="cust-section">
        <div className="cust-section-head">
          <Square size={14} /><span>分区与栏位编排</span>
          <button className="cust-add-section" onClick={addCustomSection}><Plus size={12} /> 新增分区</button>
        </div>
        <div className="cust-hint">
          拖拽分区到目标栏位；点击 × 可从版式移除，下方随时恢复
          {layout.headerStyle !== 'none' && '。基本信息已作为页眉展示'}
        </div>
        <div ref={zoneAreaRef} className="zone-area">
        {twoColumns ? (
          <div className="zone-grid">
            {renderZone(sideKey, sideLabel)}
            {renderZone(sideKey === 'left' ? 'right' : 'left', mainLabel)}
          </div>
        ) : (
          <div className="zone-drop">
            <div className="zone-drop-head"><span>单栏分区顺序</span><small>{modules.filter((m) => m.visible && (layout.headerStyle === 'none' || m.type !== 'basic')).length} 个分区</small></div>
            {modules.filter((m) => m.visible && (layout.headerStyle === 'none' || m.type !== 'basic')).map((m) => (
              <ZoneChip
                key={m.id}
                module={m}
                zoneKey="single"
                dragging={dragId === m.id}
                onMove={(id, _zone, delta) => moveSingle(id, delta)}
                onHide={toggleVisible}
                onDragStart={dragStart}
                onDragEnd={dragEnd}
              />
            ))}
          </div>
        )}
        </div>
        {hiddenModules.length > 0 && (
          <div className="hidden-zones">
            <div className="cust-label">已移除的分区</div>
            {hiddenModules.map((m) => (
              <button key={m.id} className="hidden-zone-chip" onClick={() => toggleVisible(m.id)} title="点击恢复到版式">
                <ModuleIcon type={m.type} size={12} /> {m.title} <Eye size={12} />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="cust-section">
        <div className="cust-section-head"><Sparkles size={14} /><span>页眉与装饰</span></div>
        <OptionGrid label="页眉样式" options={CUSTOM_STYLE_OPTIONS.headerStyle} value={layout.headerStyle} onChange={(v) => patchLayout({ headerStyle: v })} columns={3} />
        <OptionGrid label="页眉对齐" options={CUSTOM_STYLE_OPTIONS.headerAlign} value={layout.headerAlign} onChange={(v) => patchLayout({ headerAlign: v })} columns={3} />
        <OptionGrid label="区块标题样式" options={CUSTOM_STYLE_OPTIONS.sectionStyle} value={layout.sectionStyle} onChange={(v) => patchLayout({ sectionStyle: v })} columns={3} />
        <OptionGrid label="标题分隔线" options={CUSTOM_STYLE_OPTIONS.dividerStyle} value={layout.dividerStyle} onChange={(v) => patchLayout({ dividerStyle: v })} columns={3} />
        <OptionGrid label="要点符号" options={CUSTOM_STYLE_OPTIONS.bulletStyle} value={layout.bulletStyle} onChange={(v) => patchLayout({ bulletStyle: v })} columns={5} />
      </section>

      <section className="cust-section">
        <div className="cust-section-head"><Columns2 size={14} /><span>间距与排版</span></div>
        <SliderRow label="上下页边距" value={layout.paddingY} min={20} max={70} onChange={(v) => patchLayout({ paddingY: v })} />
        <SliderRow label="左右页边距" value={layout.paddingX} min={24} max={70} onChange={(v) => patchLayout({ paddingX: v })} />
        <SliderRow label="区块间距" value={layout.sectionGap} min={8} max={36} onChange={(v) => patchLayout({ sectionGap: v })} />
        <SliderRow label="条目间距" value={layout.itemGap} min={4} max={28} onChange={(v) => patchLayout({ itemGap: v })} />
        <SliderRow label="行距" value={layout.lineHeight} min={1.3} max={2} step={0.02} unit="" onChange={(v) => patchLayout({ lineHeight: v })} />
        <SliderRow label="正文字号" value={layout.fontSize} min={10.5} max={15} step={0.5} onChange={(v) => patchLayout({ fontSize: v })} />
        <SliderRow label="元素圆角" value={layout.cornerRadius} min={0} max={12} onChange={(v) => patchLayout({ cornerRadius: v })} />
        <SliderRow label="字间距" value={layout.letterSpacing} min={-0.5} max={2} step={0.1} onChange={(v) => patchLayout({ letterSpacing: v })} />
      </section>

      <section className="cust-section">
        <button className="cust-collapse-head" onClick={() => setCssOpen((v) => !v)}>
          <span><Code2 size={14} /> 自定义 CSS 代码（高级）</span>
          <span className="cust-collapse-right">{layout.customCss?.trim() ? '已自定义' : '展开'} {cssOpen ? <ArrowUp size={13} /> : <ArrowDown size={13} />}</span>
        </button>
        {cssOpen && (
          <div className="cust-css-body">
            <div className="cust-hint">仅自定义模板生效，实时预览与导出 PDF 同步应用。例如：</div>
            <textarea
              className="cust-css-input"
              spellCheck={false}
              value={layout.customCss || ''}
              placeholder={'.sheet--custom .r-name { letter-spacing: 6px; }\n.sheet--custom .r-entry-title { font-weight: 800; }'}
              onChange={(e) => patchLayout({ customCss: e.target.value })}
            />
            <button className="cust-mini-btn" onClick={() => patchLayout({ customCss: '' })}>清空 CSS</button>
          </div>
        )}
      </section>

      <section className="cust-section">
        <div className="cust-section-head"><BookmarkPlus size={14} /><span>我的样式方案</span></div>
        <div className="cust-hint">保存当前模板、主题色与全部自定义参数；样式方案随 JSON 备份一起导出</div>
        <div className="preset-save-row">
          <input
            className="field-input"
            placeholder="给这套样式起个名字"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') savePreset() }}
          />
          <button className="cust-mini-btn primary" onClick={savePreset}>保存</button>
        </div>
        {stylePresets.length === 0 ? (
          <div className="preset-empty">还没有保存的样式方案</div>
        ) : (
          <div className="preset-list">
            {stylePresets.map((p) => (
              <div className="preset-item" key={p.id}>
                <div className="preset-info">
                  <span className="preset-name">{p.name}</span>
                  <small>{TEMPLATES.find((t) => t.id === p.settings?.template)?.name || '预设模板'}</small>
                </div>
                <div className="preset-actions">
                  <button className="cust-mini-btn" onClick={() => applyPreset(p)}>应用</button>
                  <button className="icon-btn tiny" onClick={() => duplicatePreset(p)} title="复制方案"><Copy size={13} /></button>
                  <button className="icon-btn tiny danger-hover" onClick={() => deletePreset(p.id)} title="删除方案"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
