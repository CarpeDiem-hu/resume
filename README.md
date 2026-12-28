# 超级简历 · 在线简历编辑器

模仿「超级简历」制作的 React + Vite 简历编辑网站，蓝白极简、左侧编辑右侧 A4 实时预览，数据仅保存在本地浏览器。

## 启动

```bash
npm install
npm run dev
```

生产构建：`npm run build`，代码检查：`npm run lint`。

## 功能

- **内容编辑**：基本信息、自我评价、工作/项目/教育经历、技能特长、证书荣誉及自定义模块；模块拖拽排序、显隐切换、标题重命名、条目增删改与排序
- **模板样式**：经典单栏、左栏双栏、现代简约、极简黑白 4 套预设模板；主题色（含自定义）、字体、页边距密度、字号调节
- **自定义模板（从零搭建）**：独立「自定义模板」面板，支持 1/2 栏切换、侧栏左右位置与宽度/间距/底色、分区拖拽分配到不同栏位与栏内排序、新增/移除/恢复内容分区；细粒度控制页眉样式与对齐、区块标题装饰、分隔线、项目符号、页边距、行距、字号、圆角与字间距；支持自定义 CSS 代码实时生效；样式方案可命名保存、应用、复制、删除，并随 JSON 备份导入导出
- **实时预览**：A4 纸张实时渲染、缩放与适应窗口宽度
- **导出与备份**：点击「导出 PDF」调用浏览器打印另存为 PDF（A4 无边距，自定义 CSS 同步生效）；「备份 / 导入」支持 JSON 文件往返；编辑内容与样式方案自动保存到 localStorage

## 部署到 GitHub Pages

项目已配置 `base: './'`（资源相对路径，适配任意仓库子路径）以及 `.github/workflows/deploy.yml` 自动部署工作流：

1. 在 GitHub 新建仓库（例如 `supercv`），不要勾选初始化 README
2. 本地关联并推送：
   ```bash
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 在仓库 **Settings → Pages → Build and deployment** 中，Source 选择 **GitHub Actions**
4. 推送后约 1~2 分钟，访问 `https://<用户名>.github.io/<仓库名>/` 即可打开

## 目录结构

```
src/
  App.jsx                     应用状态、自动保存、导入导出与打印
  data/resumeData.js          数据模型、字段定义、示例简历、持久化
  components/
    TopBar.jsx                顶部工具栏
    EditorPanel.jsx           左侧模块编辑与拖拽排序
    StylePanel.jsx            预设模板与主题设置
    CustomTemplatePanel.jsx   自定义模板搭建、CSS 与样式方案管理
    PreviewPanel.jsx          A4 预览与缩放控制
    ResumeTemplates.jsx       4 套预设模板与自定义模板渲染
  index.css                   全局样式、自定义模板样式与打印分页规则
```

支持通过 URL 参数直接打开指定模板、面板或自定义版式参数，例如 `?template=sidebar`、`?tab=custom`、`?template=custom&columns=2&headerStyle=sidebar&sectionStyle=pill`。
