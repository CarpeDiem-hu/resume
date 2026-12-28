import { useEffect, useRef, useState } from 'react'
import {
  X, Plus, Sparkles, Upload, FileText, Pencil, Copy, Download, Trash2, Layers, Check,
} from 'lucide-react'
import { TEMPLATES } from '../data/resumeData'

function formatTime(ts) {
  if (!ts) return '未更新'
  const diff = Date.now() - ts
  if (diff < 60 * 1000) return '刚刚更新'
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return `今天 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function ResumeManager({
  open, onClose, resumes, activeId,
  onSelect, onCreateBlank, onCreateSample, onDuplicate,
  onRename, onDelete, onExportOne, onImportFile,
}) {
  const [editingId, setEditingId] = useState(null)
  const [draftTitle, setDraftTitle] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const startRename = (r) => {
    setEditingId(r.id)
    setDraftTitle(r.title || '')
  }

  const commitRename = (id) => {
    const title = draftTitle.trim()
    if (title) onRename(id, title)
    setEditingId(null)
  }

  return (
    <div className="modal-backdrop no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="manager-modal" role="dialog" aria-modal="true" aria-label="我的简历">
        <div className="manager-head">
          <div className="manager-title">
            <Layers size={17} />
            <span>我的简历</span>
            <span className="manager-count">{resumes.length} 份</span>
          </div>
          <button className="icon-btn" onClick={onClose} title="关闭"><X size={16} /></button>
        </div>

        <div className="manager-toolbar">
          <div className="manager-toolbar-left">
            <button className="btn btn-primary" onClick={onCreateBlank}>
              <Plus size={15} /> 新建空白简历
            </button>
            <button className="btn btn-outline" onClick={onCreateSample}>
              <Sparkles size={15} /> 从示例新建
            </button>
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
            <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
              <Upload size={15} /> 导入 JSON
            </button>
          </div>
          <span className="manager-note">数据仅保存在本机浏览器</span>
        </div>

        <div className="manager-list">
          {resumes.map((r) => {
            const tpl = TEMPLATES.find((t) => t.id === r.settings?.template)
            const isActive = r.id === activeId
            return (
              <div className={`manager-item ${isActive ? 'is-active' : ''}`} key={r.id}>
                <div className="manager-item-icon">
                  <FileText size={18} />
                </div>
                <div className="manager-item-info">
                  {editingId === r.id ? (
                    <div className="manager-rename">
                      <input
                        autoFocus
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onBlur={() => commitRename(r.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(r.id)
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                        placeholder="输入简历名称"
                      />
                      <button className="icon-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => commitRename(r.id)} title="保存名称">
                        <Check size={14} />
                      </button>
                    </div>
                  ) : (
                    <button className="manager-item-title" onClick={() => onSelect(r.id)} title={r.title || '未命名简历'}>
                      {r.title || '未命名简历'}
                    </button>
                  )}
                  <div className="manager-item-meta">
                    <span>{tpl?.name || '经典单栏'}</span>
                    <span className="meta-dot">·</span>
                    <span>{formatTime(r.updatedAt)}</span>
                    {isActive && <span className="manager-badge">编辑中</span>}
                  </div>
                </div>
                <div className="manager-item-actions">
                  <button className="icon-btn" onClick={() => startRename(r)} title="重命名"><Pencil size={14} /></button>
                  <button className="icon-btn" onClick={() => onDuplicate(r.id)} title="复制一份"><Copy size={14} /></button>
                  <button className="icon-btn" onClick={() => onExportOne(r.id)} title="导出此简历 JSON"><Download size={14} /></button>
                  <button
                    className="icon-btn danger-hover"
                    disabled={resumes.length <= 1}
                    onClick={() => onDelete(r.id)}
                    title={resumes.length <= 1 ? '至少保留一份简历' : '删除此简历'}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
