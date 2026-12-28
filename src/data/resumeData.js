// 简历数据模型、字段定义、示例数据与本地持久化
import { toRichHtml } from '../utils/richText'

export const STORAGE_KEY = 'supercv_resume_v1' // 旧版单份简历存储（仅用于迁移）
export const COLLECTION_KEY = 'supercv_resumes_v2' // 多份简历集合存储

// 使用富文本编辑的字段；true 表示默认按「每行一条」列表编辑，false 为普通段落
export const RICH_FIELDS = {
  education: { description: true },
  work: { description: true },
  project: { description: true },
  skill: { detail: false },
  certificate: { description: false },
  summary: { content: false },
  custom: { description: true },
}

// 条目字段可选的输入方式
export const FIELD_TYPES = [
  { id: 'text', name: '单行文本' },
  { id: 'richtext', name: '多行富文本' },
  { id: 'date', name: '日期' },
  { id: 'select', name: '下拉选择' },
  { id: 'tags', name: '标签' },
]

export function defaultSchemaFor(type) {
  const meta = MODULE_META[type]
  if (!meta) return []
  return meta.fields.map((f) => {
    const richList = RICH_FIELDS[type]?.[f.key]
    return {
      key: f.key,
      label: f.label,
      placeholder: f.placeholder || '',
      type: richList !== undefined ? 'richtext' : (f.type === 'select' ? 'select' : 'text'),
      list: richList !== undefined ? Boolean(richList) : false,
      options: f.options || [],
      span: f.span || 1,
      builtin: true,
    }
  })
}

export function itemSchemaFor(type, item) {
  return normalizeSchema(type, item?.schema) || defaultSchemaFor(type)
}

export function normalizeSchema(type, schema) {
  if (!Array.isArray(schema)) return null
  const defaultSchema = defaultSchemaFor(type)
  const byKey = new Map(defaultSchema.map((f) => [f.key, f]))
  const seen = new Set()
  const result = []
  for (const raw of schema) {
    if (!raw || typeof raw !== 'object') continue
    const def = byKey.get(raw.key)
    const key = def
      ? raw.key
      : (typeof raw.key === 'string' && /^cf_[a-z0-9_]+$/i.test(raw.key) ? raw.key : null)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const typeId = FIELD_TYPES.some((t) => t.id === raw.type) ? raw.type : (def?.type || 'text')
    result.push({
      key,
      label: String(raw.label || def?.label || '自定义字段').slice(0, 40),
      placeholder: def?.placeholder || '',
      type: typeId,
      list: typeId === 'richtext' ? Boolean(raw.list ?? def?.list) : false,
      options: Array.isArray(raw.options)
        ? raw.options.map((o) => String(o).slice(0, 60)).filter(Boolean)
        : (def?.options || []),
      span: raw.span === 2 ? 2 : 1,
      builtin: Boolean(def),
    })
  }
  return result.length ? result : null
}

export function normalizeTags(value) {
  const list = Array.isArray(value)
    ? value
    : String(value ?? '').split(/[,，、;；\n]/)
  const seen = new Set()
  return list
    .map((v) => String(v ?? '').trim().slice(0, 40))
    .filter((v) => v && !seen.has(v) && seen.add(v))
    .slice(0, 30)
}

export const TEMPLATES = [
  { id: 'classic', name: '经典单栏', desc: '清爽专业 · 适用性最广' },
  { id: 'sidebar', name: '左栏双栏', desc: '重点突出 · 信息层次分明' },
  { id: 'modern', name: '现代简约', desc: '留白舒适 · 互联网岗位偏好' },
  { id: 'minimal', name: '极简黑白', desc: '沉稳传统 · 国企/事业单位' },
  { id: 'custom', name: '自定义模板', desc: '从零搭建 · 自由编排版式' },
]

export const DEFAULT_CUSTOM_LAYOUT = {
  columns: 1,
  columnOrder: ['left', 'right'],
  sidebarWidth: 236,
  columnGap: 28,
  sidebarBg: 'accent',
  headerStyle: 'classic',
  headerAlign: 'left',
  sectionStyle: 'bar',
  dividerStyle: 'solid',
  bulletStyle: 'disc',
  paddingY: 44,
  paddingX: 46,
  sectionGap: 18,
  itemGap: 12,
  lineHeight: 1.58,
  fontSize: 12.5,
  cornerRadius: 0,
  letterSpacing: 0,
  customCss: '',
  placements: {},
}

export const CUSTOM_STYLE_OPTIONS = {
  headerStyle: [
    { id: 'classic', name: '经典页眉' },
    { id: 'modern', name: '色带页眉' },
    { id: 'minimal', name: '居中页眉' },
    { id: 'sidebar', name: '侧栏名片' },
    { id: 'none', name: '无页眉' },
  ],
  headerAlign: [
    { id: 'left', name: '左对齐' },
    { id: 'center', name: '居中' },
    { id: 'right', name: '右对齐' },
  ],
  sectionStyle: [
    { id: 'bar', name: '色条' },
    { id: 'underline', name: '下划线' },
    { id: 'square', name: '方块' },
    { id: 'double', name: '双线居中' },
    { id: 'pill', name: '底色块' },
    { id: 'plain', name: '无装饰' },
  ],
  dividerStyle: [
    { id: 'solid', name: '实线' },
    { id: 'dashed', name: '虚线' },
    { id: 'none', name: '无' },
  ],
  bulletStyle: [
    { id: 'disc', name: '圆点' },
    { id: 'square', name: '方块' },
    { id: 'dash', name: '短横' },
    { id: 'dot', name: '小圆点' },
    { id: 'none', name: '无' },
  ],
  sidebarBg: [
    { id: 'accent', name: '主题色' },
    { id: 'dark', name: '深色' },
    { id: 'light', name: '浅色' },
    { id: 'white', name: '白色' },
  ],
}

export const ACCENT_COLORS = [
  { name: '经典蓝', value: '#2563eb' },
  { name: '深海蓝', value: '#1e3a8a' },
  { name: '青碧绿', value: '#0d9488' },
  { name: '森林绿', value: '#15803d' },
  { name: '暖橙色', value: '#ea580c' },
  { name: '石墨灰', value: '#334155' },
]

export const FONT_OPTIONS = [
  { id: 'sans', name: '无衬线', value: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Helvetica Neue", Arial, sans-serif' },
  { id: 'serif', name: '衬线体', value: '"Songti SC", "SimSun", "Noto Serif SC", Georgia, serif' },
  { id: 'round', name: '现代黑体', value: '"Hiragino Sans GB", "Microsoft YaHei", "Source Han Sans SC", sans-serif' },
]

export const DENSITY_OPTIONS = [
  { id: 'compact', name: '紧凑' },
  { id: 'normal', name: '标准' },
  { id: 'loose', name: '宽松' },
]

export const SIZE_OPTIONS = [
  { id: 'small', name: '小' },
  { id: 'normal', name: '标准' },
  { id: 'large', name: '大' },
]

export const MODULE_META = {
  basic: { title: '基本信息', single: true, fields: [
    { key: 'name', label: '姓名', placeholder: '请输入姓名', span: 1 },
    { key: 'position', label: '求职意向', placeholder: '如：高级产品经理', span: 1 },
    { key: 'gender', label: '性别', placeholder: '如：男', span: 1 },
    { key: 'age', label: '年龄', placeholder: '如：28岁', span: 1 },
    { key: 'experience', label: '工作年限', placeholder: '如：5年', span: 1 },
    { key: 'education', label: '最高学历', placeholder: '如：本科', span: 1 },
    { key: 'phone', label: '手机号码', placeholder: '138 0000 0000', span: 1 },
    { key: 'email', label: '电子邮箱', placeholder: 'name@example.com', span: 1 },
    { key: 'city', label: '所在城市', placeholder: '如：上海', span: 1 },
    { key: 'links', label: '个人主页 / 作品集', placeholder: '如：github.com/username', span: 1 },
  ] },
  education: { title: '教育经历', fields: [
    { key: 'school', label: '学校名称', placeholder: '如：复旦大学', span: 1 },
    { key: 'major', label: '专业', placeholder: '如：信息管理与信息系统', span: 1 },
    { key: 'degree', label: '学历', placeholder: '如：本科', span: 1 },
    { key: 'startDate', label: '开始时间', placeholder: '2015.09', span: 1 },
    { key: 'endDate', label: '结束时间', placeholder: '2019.06', span: 2 },
    { key: 'description', label: '在校经历 / 补充说明', placeholder: '每行一条，预览中自动以要点展示', type: 'textarea', span: 2 },
  ] },
  work: { title: '工作经历', fields: [
    { key: 'company', label: '公司名称', placeholder: '如：XX 科技有限公司', span: 1 },
    { key: 'position', label: '职位名称', placeholder: '如：高级产品经理', span: 1 },
    { key: 'department', label: '所属部门', placeholder: '如：增长产品部', span: 1 },
    { key: 'city', label: '所在城市', placeholder: '如：杭州', span: 1 },
    { key: 'startDate', label: '开始时间', placeholder: '2021.03', span: 1 },
    { key: 'endDate', label: '结束时间', placeholder: '至今', span: 1 },
    { key: 'description', label: '工作内容与成果', placeholder: '建议用「动词 + 任务 + 量化结果」分行描述，每行一条，可加粗关键数据', type: 'textarea', span: 2 },
  ] },
  project: { title: '项目经历', fields: [
    { key: 'name', label: '项目名称', placeholder: '如：会员增长体系重构', span: 1 },
    { key: 'role', label: '担任角色', placeholder: '如：产品负责人', span: 1 },
    { key: 'startDate', label: '开始时间', placeholder: '2022.05', span: 1 },
    { key: 'endDate', label: '结束时间', placeholder: '2022.12', span: 1 },
    { key: 'description', label: '项目背景与成果', placeholder: '每行一条，突出个人贡献与数据结果', type: 'textarea', span: 2 },
  ] },
  skill: { title: '技能特长', fields: [
    { key: 'name', label: '技能名称 / 分类', placeholder: '如：数据分析与建模', span: 1 },
    { key: 'level', label: '掌握程度', type: 'select', options: ['精通', '熟练', '熟悉', '了解'], span: 1 },
    { key: 'detail', label: '技能说明', placeholder: '如：SQL、Python、A/B 实验设计与归因分析', type: 'textarea', span: 2 },
  ] },
  certificate: { title: '证书荣誉', fields: [
    { key: 'name', label: '证书 / 奖项名称', placeholder: '如：大学英语六级（CET-6）', span: 1 },
    { key: 'issuer', label: '颁发机构', placeholder: '如：教育部考试中心', span: 1 },
    { key: 'date', label: '获得时间', placeholder: '如：2018.06', span: 2 },
    { key: 'description', label: '补充说明', placeholder: '可选，如成绩或排名', type: 'textarea', span: 2 },
  ] },
  summary: { title: '自我评价', single: true, fields: [
    { key: 'content', label: '自我评价', placeholder: '用 2~4 句话概括核心优势、行业经验与求职方向', type: 'textarea', span: 2 },
  ] },
  custom: { title: '自定义模块', fields: [
    { key: 'title', label: '条目标题', placeholder: '如：公开发表的文章 / 志愿经历', span: 1 },
    { key: 'subtitle', label: '副标题', placeholder: '如：主办方 / 角色', span: 1 },
    { key: 'date', label: '时间', placeholder: '如：2023.04', span: 2 },
    { key: 'description', label: '详细描述', placeholder: '每行一条', type: 'textarea', span: 2 },
  ] },
}

export const MODULE_ICONS = {
  basic: 'User',
  education: 'GraduationCap',
  work: 'Briefcase',
  project: 'FolderKanban',
  skill: 'Wrench',
  certificate: 'Award',
  summary: 'FileText',
  custom: 'LayoutGrid',
}

export const SIDEBAR_MODULES = new Set(['basic', 'skill', 'certificate', 'custom'])

export function createEmptyItem(type, schema) {
  const entry = {}
  const fields = schema || defaultSchemaFor(type)
  for (const field of fields) {
    entry[field.key] = field.type === 'tags' ? [] : ''
  }
  return entry
}

export function createSampleResume() {
  return {
    title: '张明_高级产品经理简历',
    modules: [
      {
        id: 'mod_basic',
        type: 'basic',
        title: '基本信息',
        visible: true,
        items: [{
          name: '张明',
          position: '高级产品经理',
          gender: '男',
          age: '29岁',
          experience: '6年经验',
          education: '本科',
          phone: '138-0013-8000',
          email: 'zhangming@example.com',
          city: '上海',
          links: 'github.com/zhangming',
        }],
      },
      {
        id: 'mod_summary',
        type: 'summary',
        title: '自我评价',
        visible: true,
        items: [{
          content: '6 年互联网产品经验，专注用户增长与商业化方向，主导过 3 个从 0 到 1 的核心项目。擅长以数据驱动决策，通过 A/B 实验与漏斗分析持续优化转化链路；具备跨团队推动能力，能高效协同研发、设计、运营达成业务目标。',
        }],
      },
      {
        id: 'mod_work',
        type: 'work',
        title: '工作经历',
        visible: true,
        items: [
          {
            company: '星河科技有限公司',
            position: '高级产品经理',
            department: '用户增长部',
            startDate: '2021.04',
            endDate: '至今',
            description: '负责 App 新用户注册与首单转化链路，重构新手引导与权益发放策略，首周转化率由 18.6% 提升至 27.3%，月均新增付费用户增加 4.2 万\n搭建用户分层与生命周期运营体系，设计 12 个自动化触达场景，30 日留存率提升 6.8 个百分点\n牵头建立增长实验平台，将平均实验周期从 3 周缩短至 8 天，年度累计完成 80+ 组 A/B 实验',
          },
          {
            company: '云图网络有限公司',
            position: '产品经理',
            department: '商业化产品组',
            startDate: '2019.07',
            endDate: '2021.03',
            description: '负责会员订阅与广告变现产品，设计阶梯定价与组合套餐，会员续费率提升 11%\n协同算法团队优化推荐位竞价策略，eCPM 提升 23%，季度广告收入环比增长 18%',
          },
        ],
      },
      {
        id: 'mod_project',
        type: 'project',
        title: '项目经历',
        visible: true,
        items: [
          {
            name: '会员增长体系从 0 到 1',
            role: '产品负责人',
            startDate: '2022.03',
            endDate: '2022.11',
            description: '背景：免费用户付费转化乏力，付费率长期低于行业均值。主导完成用户价值分层、权益包设计与定价测试\n成果：上线 6 个月后付费转化率提升至 8.4%，年度会员收入突破 3600 万元，获公司年度最佳产品奖',
          },
          {
            name: '数据看板与实验平台建设',
            role: '核心产品',
            startDate: '2023.02',
            endDate: '2023.08',
            description: '整合埋点、指标口径与实验分流能力，为业务方提供自助式分析工具\n覆盖 9 条业务线，日均实验创建量提升 3 倍，减少重复数据需求约 60%',
          },
        ],
      },
      {
        id: 'mod_education',
        type: 'education',
        title: '教育经历',
        visible: true,
        items: [
          {
            school: '复旦大学',
            major: '信息管理与信息系统',
            degree: '本科',
            startDate: '2015.09',
            endDate: '2019.06',
            description: 'GPA 3.7 / 4.0，专业前 15%\n校学生会信息部部长，组织 4 场校级技术分享活动',
          },
        ],
      },
      {
        id: 'mod_skill',
        type: 'skill',
        title: '技能特长',
        visible: true,
        items: [
          { name: '数据分析', level: '精通', detail: 'SQL、Python、A/B 实验设计、漏斗与归因分析' },
          { name: '产品工具', level: '精通', detail: 'Figma、Axure、墨刀、Notion、Jira' },
          { name: '语言能力', level: '熟练', detail: '英语 CET-6，可独立阅读英文产品文档与进行商务沟通' },
        ],
      },
      {
        id: 'mod_certificate',
        type: 'certificate',
        title: '证书荣誉',
        visible: true,
        items: [
          { name: '大学英语六级（CET-6）', issuer: '教育部考试中心', date: '2017.12', description: '588 分' },
          { name: '公司年度最佳产品奖', issuer: '星河科技有限公司', date: '2022.12', description: '会员增长体系项目' },
        ],
      },
    ],
    settings: {
      template: 'classic',
      accent: '#2563eb',
      font: 'sans',
      density: 'normal',
      size: 'normal',
      customLayout: { ...DEFAULT_CUSTOM_LAYOUT, placements: {} },
    },
    stylePresets: [],
  }
}

export function normalizeResume(parsed) {
  const sample = createSampleResume()
  const settings = { ...sample.settings, ...(parsed.settings || {}) }
  settings.customLayout = {
    ...DEFAULT_CUSTOM_LAYOUT,
    ...(settings.customLayout || {}),
    placements: { ...(settings.customLayout?.placements || {}) },
    columnOrder: Array.isArray(settings.customLayout?.columnOrder)
      ? settings.customLayout.columnOrder
      : ['left', 'right'],
  }
  const modules = (parsed.modules || []).map((m) => ({
    ...m,
    items: (m.items || []).map((item) => {
      const schema = normalizeSchema(m.type, item.schema)
      const fields = schema || defaultSchemaFor(m.type)
      const next = { ...item }
      if (schema) next.schema = schema
      else delete next.schema
      for (const field of fields) {
        const val = next[field.key]
        if (val == null) continue
        if (field.type === 'richtext') {
          next[field.key] = toRichHtml(Array.isArray(val) ? val.join(' ') : val, { list: field.list })
        } else if (field.type === 'tags') {
          next[field.key] = normalizeTags(val)
        } else if (Array.isArray(val)) {
          next[field.key] = val.map((v) => String(v ?? '')).join(' · ')
        }
      }
      return next
    }),
  }))
  return {
    title: parsed.title || '我的简历',
    modules,
    settings,
    stylePresets: Array.isArray(parsed.stylePresets) ? parsed.stylePresets : [],
  }
}

export function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function makeResumeRecord(resume, id = createId()) {
  return {
    ...normalizeResume(resume),
    id,
    updatedAt: resume.updatedAt || Date.now(),
  }
}

export function createBlankResume(title = '未命名简历') {
  const sample = createSampleResume()
  const types = ['basic', 'summary', 'work', 'project', 'education', 'skill', 'certificate']
  return {
    title,
    modules: types.map((type) => ({
      id: `mod_${type}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      title: MODULE_META[type].title,
      visible: true,
      items: [createEmptyItem(type)],
    })),
    settings: { ...sample.settings },
    stylePresets: [],
  }
}

function applyUrlOverrides(collection) {
  const params = new URLSearchParams(window.location.search)
  const templateParam = params.get('template')
  const overrides = {}
  for (const [key, defaultValue] of Object.entries(DEFAULT_CUSTOM_LAYOUT)) {
    const raw = params.get(key)
    if (raw === null) continue
    overrides[key] = typeof defaultValue === 'number' ? Number(raw) : raw
  }
  if (!templateParam && !Object.keys(overrides).length) return collection
  return {
    ...collection,
    resumes: collection.resumes.map((r) => {
      if (r.id !== collection.activeId) return r
      const settings = { ...r.settings }
      if (templateParam && TEMPLATES.some((t) => t.id === templateParam)) {
        settings.template = templateParam
      }
      if (Object.keys(overrides).length) {
        settings.customLayout = { ...settings.customLayout, ...overrides }
      }
      return { ...r, settings }
    }),
  }
}

export function loadResumeCollection() {
  try {
    const raw = localStorage.getItem(COLLECTION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.resumes) && parsed.resumes.length) {
        const resumes = parsed.resumes
          .filter((r) => r && Array.isArray(r.modules) && r.modules.every((m) => m && Array.isArray(m.items)))
          .map((r) => makeResumeRecord(r, r.id || createId()))
        if (resumes.length) {
          const activeId = resumes.some((r) => r.id === parsed.activeId) ? parsed.activeId : resumes[0].id
          return applyUrlOverrides({ activeId, resumes })
        }
      }
    }
    // 兼容旧版单份简历数据，自动迁移到多份集合
    const legacy = localStorage.getItem(STORAGE_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy)
      if (parsed && Array.isArray(parsed.modules)) {
        const record = makeResumeRecord(parsed)
        const collection = { activeId: record.id, resumes: [record] }
        saveResumeCollection(collection)
        return applyUrlOverrides(collection)
      }
    }
  } catch {
    // 存储损坏时回退到示例简历
  }
  const record = makeResumeRecord(createSampleResume())
  const collection = { activeId: record.id, resumes: [record] }
  saveResumeCollection(collection)
  return applyUrlOverrides(collection)
}

export function saveResumeCollection(collection) {
  try {
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(collection))
    return true
  } catch {
    return false
  }
}

export function loadResume() {
  const { resumes, activeId } = loadResumeCollection()
  return resumes.find((r) => r.id === activeId) || resumes[0]
}

export function parseImportedResumes(text) {
  const parsed = JSON.parse(text)
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.resumes)
      ? parsed.resumes
      : parsed && Array.isArray(parsed.modules)
        ? [parsed]
        : null
  if (!list || !list.length) throw new Error('没有可导入的简历数据')
  if (!list.every((r) => r && Array.isArray(r.modules) && r.modules.every((m) => m && Array.isArray(m.items)))) {
    throw new Error('简历数据格式不正确')
  }
  return list.map((r) => makeResumeRecord(r))
}

export function downloadResumeJson(resume) {
  const blob = new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(resume.title || '我的简历').replace(/[\\/:*?"<>|]/g, '_')}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadAllResumesJson(collection) {
  const payload = {
    app: 'supercv',
    version: 2,
    exportedAt: new Date().toISOString(),
    resumes: collection.resumes,
  }
  const date = new Date().toISOString().slice(0, 10)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `简历备份_${date}.json`
  a.click()
  URL.revokeObjectURL(url)
}
