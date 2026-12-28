import { useRef } from 'react'
import { FileText, Upload, Download, RotateCcw, Printer, Check, CloudOff, Layers } from 'lucide-react'

export default function TopBar({
  title, onTitleChange, onImportFile, onExport, onReset, onPrint, saved,
  resumeCount = 1, onOpenManager,
}) {
  const fileRef = useRef(null)

  return (
    <header className="topbar no-print">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-mark"><FileText size={18} strokeWidth={2.4} /></div>
          <div className="brand-text">
            <span className="brand-name">超级简历</span>
            <span className="brand-sub">在线简历编辑器</span>
          </div>
        </div>
        <span className="topbar-divider" />
        <button className="btn btn-resumes" onClick={onOpenManager} title="管理多份简历">
          <Layers size={15} /> 我的简历
          <span className="resume-count">{resumeCount}</span>
        </button>
        <span className="topbar-divider" />
        <div className="doc-title-wrap">
          <input
            className="doc-title"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="简历名称"
            placeholder="未命名简历"
            spellCheck={false}
          />
          <span className={`save-hint ${saved ? 'is-saved' : ''}`}>
            {saved ? <Check size={12} /> : <CloudOff size={12} />}
            {saved ? '已自动保存到本地' : '保存中…'}
          </span>
        </div>
      </div>

      <div className="topbar-actions">
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onImportFile(file)
            e.target.value = ''
          }}
        />
        <button className="btn btn-ghost" onClick={() => fileRef.current?.click()} title="导入 JSON 并新增为独立简历">
          <Upload size={15} /> 导入
        </button>
        <button className="btn btn-ghost" onClick={onExport} title="备份全部简历为 JSON 文件">
          <Download size={15} /> 备份
        </button>
        <button className="btn btn-ghost" onClick={onReset} title="将当前简历恢复为内置示例">
          <RotateCcw size={15} /> 重置
        </button>
        <span className="topbar-divider" />
        <button className="btn btn-primary" onClick={onPrint}>
          <Printer size={15} /> 导出 PDF
        </button>
      </div>
    </header>
  )
}
