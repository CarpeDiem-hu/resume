# 超级简历 · 在线简历编辑器

模仿「超级简历」制作的 React + Vite 简历编辑网站，蓝白极简、左侧编辑右侧 A4 实时预览，数据仅保存在本地浏览器。

## 启动

```bash
npm install
npm run dev
```

生产构建：`npm run build`，代码检查：`npm run lint`。

## 功能

- **多份简历管理**：顶部「我的简历」入口可新建空白简历 / 从示例新建、切换、重命名、复制、单份导出与删除；自动兼容旧版单份简历数据并迁移至本地多份存储；`?manager=1` 可直接打开管理弹窗
- **内容编辑（富文本）**：基本信息、自我评价、工作/项目/教育经历、技能特长、证书荣誉及自定义模块；模块拖拽排序、显隐切换、标题重命名、条目增删改与排序。描述/说明/自评等长文本字段支持富文本编辑（加粗、斜体、下划线、删除线、有序/无序列表、文字颜色、高亮、链接、撤销、清除格式），粘贴内容与导入 JSON 均经 HTML 白名单净化；旧版纯文本数据自动迁移为按行分点的富文本
- **模板样式**：经典单栏、左栏双栏、现代简约、极简黑白 4 套预设模板；主题色（含自定义）、字体、页边距密度、字号调节
- **自定义模板（从零搭建）**：独立「自定义模板」面板，支持 1/2 栏切换、侧栏左右位置与宽度/间距/底色、分区拖拽分配到不同栏位与栏内排序、新增/移除/恢复内容分区；细粒度控制页眉样式与对齐、区块标题装饰、分隔线、项目符号、页边距、行距、字号、圆角与字间距；支持自定义 CSS 代码实时生效；样式方案可命名保存、应用、复制、删除，并随 JSON 备份导入导出
- **实时预览**：A4 纸张实时渲染、缩放与适应窗口宽度
- **导出与备份**：点击「导出 PDF」调用浏览器打印另存为 PDF（A4 无边距，自定义 CSS 同步生效）；「备份」导出全部简历的 JSON 包，「导入」将单份简历或备份包作为新简历加入（不覆盖当前简历），管理弹窗内可单独导出某一份；编辑内容、样式方案与当前选中简历自动保存在 localStorage

## 在线访问

已部署至 GitHub Pages：**https://carpediem-hu.github.io/resume/**

## 部署到 GitHub Pages

项目已配置 `base: './'`（资源相对路径，适配任意仓库子路径）以及 `.github/workflows/deploy.yml` 自动部署工作流，Pages 已启用（Build type: GitHub Actions）。以后只需推送到 `main`，工作流会自动构建并发布：

## 目录结构

```
src/
  App.jsx                     应用状态、自动保存、导入导出与打印
  data/resumeData.js          数据模型、字段定义、示例简历、持久化
  components/
    TopBar.jsx                顶部工具栏与「我的简历」入口
    ResumeManager.jsx         多份简历管理弹窗
    EditorPanel.jsx           左侧模块编辑与拖拽排序
    RichTextEditor.jsx        富文本编辑器（工具栏与粘贴净化）
    utils/richText.js         HTML 白名单净化与纯文本/富文本互转
    StylePanel.jsx            预设模板与主题设置
    CustomTemplatePanel.jsx   自定义模板搭建、CSS 与样式方案管理
    PreviewPanel.jsx          A4 预览与缩放控制
    ResumeTemplates.jsx       4 套预设模板与自定义模板渲染
  index.css                   全局样式、自定义模板样式与打印分页规则
```

支持通过 URL 参数直接打开指定模板、面板或自定义版式参数，例如 `?template=sidebar`、`?tab=custom`、`?template=custom&columns=2&headerStyle=sidebar&sectionStyle=pill`。
