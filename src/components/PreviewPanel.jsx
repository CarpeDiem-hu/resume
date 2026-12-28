import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, Maximize2, FileCheck2 } from 'lucide-react'
import ResumeSheet, { SheetPage, buildSheetModel } from './ResumeTemplates'
import { countFlowPages, markOversizedLeaves, syncSplitLeaves } from '../utils/pagination'
import { FONT_OPTIONS, TEMPLATES, DEFAULT_CUSTOM_LAYOUT } from '../data/resumeData'

const DENSITY = {
  compact: { padY: 34, padX: 40, sectionGap: 14, itemGap: 9, line: 1.48 },
  normal: { padY: 44, padX: 46, sectionGap: 18, itemGap: 12, line: 1.58 },
  loose: { padY: 54, padX: 52, sectionGap: 23, itemGap: 16, line: 1.68 },
}

const SIZE = {
  small: { base: 11.5, name: 26, section: 12.5 },
  normal: { base: 12.5, name: 29, section: 13.5 },
  large: { base: 13.5, name: 32, section: 14.5 },
}

export default function PreviewPanel({ resume }) {
  const [zoom, setZoom] = useState(0.9)
  const [flowPages, setFlowPages] = useState(null)
  const stageRef = useRef(null)
  const measureRef = useRef(null)
  const pagesRef = useRef(null)
  const { settings } = resume

  const fitWidth = () => {
    if (!stageRef.current) return
    const available = stageRef.current.clientWidth - 56
    const next = Math.min(1.25, Math.max(0.45, Math.round((available / 794) * 100) / 100))
    setZoom(next)
  }

  useEffect(() => {
    fitWidth()
    window.addEventListener('resize', fitWidth)
    return () => window.removeEventListener('resize', fitWidth)
  }, [])

  const density = DENSITY[settings.density] || DENSITY.normal
  const size = SIZE[settings.size] || SIZE.normal
  const font = FONT_OPTIONS.find((f) => f.id === settings.font) || FONT_OPTIONS[0]
  const templateName = TEMPLATES.find((t) => t.id === settings.template)?.name || '经典单栏'

  const styleVars = useMemo(() => {
    if (settings.template === 'custom') {
      const cl = { ...DEFAULT_CUSTOM_LAYOUT, ...(settings.customLayout || {}) }
      return {
        '--r-accent': settings.accent,
        '--r-font-family': font.value,
        '--r-pad-y': `${cl.paddingY}px`,
        '--r-pad-x': `${cl.paddingX}px`,
        '--r-section-gap': `${cl.sectionGap}px`,
        '--r-item-gap': `${cl.itemGap}px`,
        '--r-line': cl.lineHeight,
        '--r-font-size': `${cl.fontSize}px`,
        '--r-name-size': `${cl.fontSize + 16.5}px`,
        '--r-section-size': `${cl.fontSize + 1}px`,
        '--c-sidebar-width': `${cl.sidebarWidth}px`,
        '--c-column-gap': `${cl.columnGap}px`,
        '--c-corner-radius': `${cl.cornerRadius}px`,
        '--c-letter-spacing': `${cl.letterSpacing}px`,
      }
    }
    return {
      '--r-accent': settings.accent,
      '--r-font-family': font.value,
      '--r-pad-y': `${density.padY}px`,
      '--r-pad-x': `${density.padX}px`,
      '--r-section-gap': `${density.sectionGap}px`,
      '--r-item-gap': `${density.itemGap}px`,
      '--r-line': density.line,
      '--r-font-size': `${size.base}px`,
      '--r-name-size': `${size.name}px`,
      '--r-section-size': `${size.section}px`,
    }
  }, [settings, density, size, font])

  const model = useMemo(() => buildSheetModel(resume), [resume])

  // 测量隐藏版面里每条流生成了多少列（每列一页），内容或样式变化后重排
  useLayoutEffect(() => {
    const root = measureRef.current
    if (!root) return undefined
    let alive = true
    const recount = () => {
      if (!alive) return
      // 超过一整页的单段标记为可在行间断开，避免被整体挪到下一页留下大块空白
      for (let k = 0; k < 3; k++) {
        if (!markOversizedLeaves(root)) break
      }
      setFlowPages(countFlowPages(root))
    }
    recount()
    // 字体加载完成后行高/换行可能变化，补测一次
    if (document.fonts?.ready) document.fonts.ready.then(recount)
    return () => { alive = false }
  }, [resume, model, styleVars])

  // 页面渲染完成后，把测量层的超长段落标记同步到各页副本
  useLayoutEffect(() => {
    syncSplitLeaves(measureRef.current, pagesRef.current)
  }, [flowPages, resume, model, styleVars])

  const pageCount = flowPages ? Math.max(1, ...flowPages) : 0

  return (
    <main className="preview-panel no-print">
      <div className="preview-toolbar">
        <div className="preview-toolbar-left">
          <FileCheck2 size={15} />
          <span className="preview-title">实时预览</span>
          <span className="preview-badge">{templateName}</span>
          <span className="preview-a4">
            A4 · 210 × 297 mm{pageCount ? ` · 共 ${pageCount} 页` : ''}
          </span>
        </div>
        <div className="zoom-controls">
          <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))} title="缩小">
            <ZoomOut size={15} />
          </button>
          <span className="zoom-value">{Math.round(zoom * 100)}%</span>
          <button className="icon-btn" onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)))} title="放大">
            <ZoomIn size={15} />
          </button>
          <button className="icon-btn" onClick={fitWidth} title="适应窗口宽度">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      <div className="preview-stage" ref={stageRef}>
        {/* 隐藏测量层：连续排版，不参与展示与打印 */}
        <div className="sheet-measure" style={styleVars} aria-hidden="true">
          <div ref={measureRef}>
            <ResumeSheet resume={resume} />
          </div>
        </div>

        {flowPages && (
          <div className="pages" style={styleVars} ref={pagesRef}>
            {Array.from({ length: pageCount }, (_, i) => (
              <div className="page-wrap" key={i}>
                <div className="sheet-frame" style={{ zoom }}>
                  <SheetPage model={model} pageIndex={i} flowPages={flowPages} />
                </div>
                <div className="page-label">第 {i + 1} / {pageCount} 页</div>
              </div>
            ))}
          </div>
        )}

        <div className="preview-footer-tip">
          {pageCount > 1
            ? `已按 A4 自动分页，共 ${pageCount} 页；导出 PDF 与预览分页一致`
            : '按 A4 纸张排版，导出 PDF 与预览一致'}
        </div>
      </div>
    </main>
  )
}
