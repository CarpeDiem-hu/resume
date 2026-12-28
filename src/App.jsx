import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import TopBar from './components/TopBar'
import EditorPanel from './components/EditorPanel'
import PreviewPanel from './components/PreviewPanel'
import {
  loadResume, saveResume, downloadResumeJson, createSampleResume, normalizeResume,
} from './data/resumeData'

export default function App() {
  const [resume, setResume] = useState(loadResume)
  const [lastSaved, setLastSaved] = useState(() => JSON.stringify(resume))
  const [toast, setToast] = useState(null)
  const timerRef = useRef(null)
  const toastRef = useRef(null)

  useEffect(() => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (saveResume(resume)) setLastSaved(JSON.stringify(resume))
    }, 350)
    return () => clearTimeout(timerRef.current)
  }, [resume])

  const saved = lastSaved === JSON.stringify(resume)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    clearTimeout(toastRef.current)
    toastRef.current = setTimeout(() => setToast(null), 3000)
  }

  const handleImport = async (file) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (!parsed || !Array.isArray(parsed.modules) || !parsed.modules.every((m) => m && Array.isArray(m.items))) {
        throw new Error('格式不正确')
      }
      setResume(normalizeResume(parsed))
      showToast('简历导入成功')
    } catch {
      showToast('导入失败：请选择本工具导出的 JSON 备份文件', 'error')
    }
  }

  const handleReset = () => {
    if (!window.confirm('确定恢复为内置示例简历吗？当前编辑内容将被覆盖（建议先点击「备份」）。')) return
    setResume(createSampleResume())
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

  const customCss = resume.settings.template === 'custom'
    ? String(resume.settings.customLayout?.customCss || '').replace(/<\/?style/gi, '')
    : ''

  return (
    <div className="app-shell">
      {customCss.trim() && <style data-custom-resume-css>{customCss}</style>}
      <TopBar
        title={resume.title}
        onTitleChange={(title) => setResume((prev) => ({ ...prev, title }))}
        onImportFile={handleImport}
        onExport={() => { downloadResumeJson(resume); showToast('已下载 JSON 备份文件') }}
        onReset={handleReset}
        onPrint={handlePrint}
        saved={saved}
      />
      <div className="workspace">
        <EditorPanel
          resume={resume}
          onModulesChange={(modules) => setResume((prev) => ({ ...prev, modules }))}
          onSettingsChange={(settings) => setResume((prev) => ({ ...prev, settings }))}
          onPresetsChange={(stylePresets) => setResume((prev) => ({ ...prev, stylePresets }))}
        />
        <PreviewPanel resume={resume} />
      </div>
      {toast && (
        <div className={`toast toast--${toast.type} no-print`}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
