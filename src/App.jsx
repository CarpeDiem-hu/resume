import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import TopBar from './components/TopBar'
import EditorPanel from './components/EditorPanel'
import PreviewPanel from './components/PreviewPanel'
import ResumeManager from './components/ResumeManager'
import {
  loadResumeCollection, saveResumeCollection, downloadResumeJson, downloadAllResumesJson,
  createSampleResume, createBlankResume, makeResumeRecord, parseImportedResumes,
} from './data/resumeData'

export default function App() {
  const [collection, setCollection] = useState(loadResumeCollection)
  const [managerOpen, setManagerOpen] = useState(
    () => new URLSearchParams(window.location.search).get('manager') === '1'
  )
  const [lastSaved, setLastSaved] = useState(() => JSON.stringify(collection))
  const [toast, setToast] = useState(null)
  const timerRef = useRef(null)
  const toastRef = useRef(null)

  const resume = collection.resumes.find((r) => r.id === collection.activeId) || collection.resumes[0]

  useEffect(() => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (saveResumeCollection(collection)) setLastSaved(JSON.stringify(collection))
    }, 350)
    return () => clearTimeout(timerRef.current)
  }, [collection])

  const saved = lastSaved === JSON.stringify(collection)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    clearTimeout(toastRef.current)
    toastRef.current = setTimeout(() => setToast(null), 3000)
  }

  const updateActive = (updater) => {
    setCollection((prev) => ({
      ...prev,
      resumes: prev.resumes.map((r) => (
        r.id === prev.activeId
          ? { ...updater(r), id: r.id, updatedAt: Date.now() }
          : r
      )),
    }))
  }

  const handleImport = async (file) => {
    try {
      const imported = parseImportedResumes(await file.text())
      setCollection((prev) => ({
        activeId: imported[0].id,
        resumes: [...imported, ...prev.resumes],
      }))
      setManagerOpen(false)
      showToast(`已导入 ${imported.length} 份简历`)
    } catch {
      showToast('导入失败：请选择本工具导出的 JSON 备份文件', 'error')
    }
  }

  const handleReset = () => {
    if (!window.confirm('确定将当前简历恢复为内置示例简历吗？当前编辑内容将被覆盖（建议先点击「备份」）。')) return
    setCollection((prev) => ({
      ...prev,
      resumes: prev.resumes.map((r) => (
        r.id === prev.activeId
          ? makeResumeRecord(createSampleResume(), r.id)
          : r
      )),
    }))
    showToast('已恢复示例简历')
  }

  const handlePrint = () => {
    const originalTitle = document.title
    document.title = resume.title || '我的简历'
    const restore = () => {
      document.title = originalTitle
      window.removeEventListener('afterprint', restore)
    }
    window.addEventListener('afterprint', restore)
    window.print()
    setTimeout(restore, 2000)
  }

  const handleSelect = (id) => {
    setCollection((prev) => ({ ...prev, activeId: id }))
    setManagerOpen(false)
  }

  const handleCreate = (factory, message) => {
    const record = makeResumeRecord(factory())
    setCollection((prev) => ({
      activeId: record.id,
      resumes: [record, ...prev.resumes],
    }))
    setManagerOpen(false)
    showToast(message)
  }

  const handleDuplicate = (id) => {
    const source = collection.resumes.find((r) => r.id === id)
    if (!source) return
    const copy = makeResumeRecord({ ...source, title: `${source.title || '未命名简历'}_副本` })
    setCollection((prev) => ({
      activeId: copy.id,
      resumes: [copy, ...prev.resumes],
    }))
    showToast('已复制简历')
  }

  const handleRename = (id, title) => {
    setCollection((prev) => ({
      ...prev,
      resumes: prev.resumes.map((r) => (r.id === id ? { ...r, title, updatedAt: Date.now() } : r)),
    }))
  }

  const handleDelete = (id) => {
    if (collection.resumes.length <= 1) return
    const target = collection.resumes.find((r) => r.id === id)
    if (!target) return
    if (!window.confirm(`确定删除「${target.title || '未命名简历'}」吗？此操作不可恢复（建议先备份）。`)) return
    setCollection((prev) => {
      const resumes = prev.resumes.filter((r) => r.id !== id)
      return { activeId: prev.activeId === id ? resumes[0].id : prev.activeId, resumes }
    })
    showToast('已删除简历')
  }

  const handleExportOne = (id) => {
    const target = collection.resumes.find((r) => r.id === id)
    if (!target) return
    downloadResumeJson(target)
    showToast(`已下载「${target.title || '未命名简历'}」的 JSON 备份`)
  }

  const customCss = resume.settings.template === 'custom'
    ? String(resume.settings.customLayout?.customCss || '').replace(/<\/?style/gi, '')
    : ''

  return (
    <div className="app-shell">
      {customCss.trim() && <style data-custom-resume-css>{customCss}</style>}
      <TopBar
        title={resume.title}
        onTitleChange={(title) => updateActive((prev) => ({ ...prev, title }))}
        onImportFile={handleImport}
        onExport={() => {
          downloadAllResumesJson(collection)
          showToast(`已下载全部 ${collection.resumes.length} 份简历的 JSON 备份`)
        }}
        onReset={handleReset}
        onPrint={handlePrint}
        saved={saved}
        resumeCount={collection.resumes.length}
        onOpenManager={() => setManagerOpen(true)}
      />
      <div className="workspace">
        <EditorPanel
          resume={resume}
          onModulesChange={(modules) => updateActive((prev) => ({ ...prev, modules }))}
          onSettingsChange={(settings) => updateActive((prev) => ({ ...prev, settings }))}
          onPresetsChange={(stylePresets) => updateActive((prev) => ({ ...prev, stylePresets }))}
        />
        <PreviewPanel resume={resume} />
      </div>
      {managerOpen && (
        <ResumeManager
          open
          onClose={() => setManagerOpen(false)}
          resumes={collection.resumes}
          activeId={collection.activeId}
          onSelect={handleSelect}
          onCreateBlank={() => handleCreate(createBlankResume, '已新建空白简历')}
          onCreateSample={() => handleCreate(createSampleResume, '已从示例新建简历')}
          onDuplicate={handleDuplicate}
          onRename={handleRename}
          onDelete={handleDelete}
          onExportOne={handleExportOne}
          onImportFile={handleImport}
        />
      )}
      {toast && (
        <div className={`toast toast--${toast.type} no-print`}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
