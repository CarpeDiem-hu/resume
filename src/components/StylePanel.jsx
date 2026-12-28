import { Check } from 'lucide-react'
import { ACCENT_COLORS, TEMPLATES, FONT_OPTIONS, DENSITY_OPTIONS, SIZE_OPTIONS } from '../data/resumeData'

function TemplateThumb({ id, accent }) {
  return (
    <div className={`tpl-thumb tpl-thumb--${id}`} style={{ '--thumb-accent': accent }}>
      {id === 'sidebar' || id === 'custom' ? (
        <>
          <div className="thumb-side" />
          <div className="thumb-main">
            <div className="thumb-line w70 strong" />
            <div className="thumb-line w90" />
            <div className="thumb-line w60 accent" />
            <div className="thumb-line w95" />
            <div className="thumb-line w80" />
            <div className="thumb-line w60 accent" />
            <div className="thumb-line w90" />
          </div>
        </>
      ) : (
        <>
          <div className={`thumb-head ${id === 'minimal' ? 'center' : ''}`}>
            <div className="thumb-line w45 strong" />
            <div className="thumb-line w70" />
          </div>
          <div className={`thumb-line w35 accent ${id === 'minimal' ? 'center' : ''}`} />
          <div className="thumb-line w95" />
          <div className="thumb-line w80" />
          <div className={`thumb-line w35 accent ${id === 'minimal' ? 'center' : ''}`} />
          <div className="thumb-line w90" />
          <div className="thumb-line w70" />
        </>
      )}
    </div>
  )
}

export default function StylePanel({ settings, onChange, onOpenBuilder }) {
  const update = (key, value) => onChange({ ...settings, [key]: value })

  const selectTemplate = (tpl) => {
    update('template', tpl.id)
    if (tpl.id === 'custom') onOpenBuilder?.()
  }

  return (
    <div className="style-panel">
      <section className="style-section">
        <div className="style-section-title">选择模板</div>
        <div className="template-grid">
          {TEMPLATES.map((tpl) => {
            const active = settings.template === tpl.id
            return (
              <button
                key={tpl.id}
                className={`template-card ${active ? 'active' : ''}`}
                onClick={() => selectTemplate(tpl)}
              >
                <div className="template-card-preview">
                  <TemplateThumb id={tpl.id} accent={settings.accent} />
                  {active && <span className="template-check"><Check size={12} strokeWidth={3} /></span>}
                </div>
                <div className="template-card-name">{tpl.name}</div>
                <div className="template-card-desc">{tpl.desc}</div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="style-section">
        <div className="style-section-title">主题颜色</div>
        <div className="color-row">
          {ACCENT_COLORS.map((color) => (
            <button
              key={color.value}
              className={`color-dot ${settings.accent.toLowerCase() === color.value ? 'active' : ''}`}
              style={{ background: color.value, '--dot-color': color.value }}
              title={color.name}
              onClick={() => update('accent', color.value)}
            >
              {settings.accent.toLowerCase() === color.value && <Check size={13} strokeWidth={3} />}
            </button>
          ))}
          <label className="color-custom" title="自定义颜色">
            <input
              type="color"
              value={settings.accent}
              onChange={(e) => update('accent', e.target.value)}
            />
            <span>自定义</span>
          </label>
        </div>
      </section>

      <section className="style-section">
        <div className="style-section-title">字体</div>
        <div className="seg-group">
          {FONT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              className={`seg-btn ${settings.font === opt.id ? 'active' : ''}`}
              onClick={() => update('font', opt.id)}
            >
              {opt.name}
            </button>
          ))}
        </div>
      </section>

      <section className="style-section style-row">
        <div>
          <div className="style-section-title">页边距密度</div>
          <div className="seg-group">
            {DENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                className={`seg-btn ${settings.density === opt.id ? 'active' : ''}`}
                onClick={() => update('density', opt.id)}
              >
                {opt.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="style-section-title">字号</div>
          <div className="seg-group">
            {SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                className={`seg-btn ${settings.size === opt.id ? 'active' : ''}`}
                onClick={() => update('size', opt.id)}
              >
                {opt.name}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
