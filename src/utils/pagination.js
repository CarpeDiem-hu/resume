// A4 分页：利用浏览器原生多列排版（CSS Multi-column）做真正的流式分页。
// 每个版面流渲染成一个固定高度、单列宽的 multicol 容器：
//   - 内容超过一页时，浏览器会自动在右侧生成“溢出列”，每一列就是一页；
//   - 断页位置由排版引擎决定：优先在段落/条目之间断开（break-inside: avoid），
//     只有单个段落本身超过一整页时才会在行与行之间拆分；
//   - 这样“模块”不再需要整体搬到下一页，可以自然跨页续排。
// 这里负责数出每条流一共生成了多少列（即多少页），并标记超长段落。

// 不可再拆的叶子文本块（与 index.css 的断页规则对应）
export const FLOW_LEAF_SELECTOR = [
  '.r-part > p',
  '.r-part > div',
  '.r-part > blockquote',
  '.r-part.r-bullets > li',
  '.r-part > ul > li:not(:has(p, div, ul, ol, blockquote))',
  '.r-part > ol > li:not(:has(p, div, ul, ol, blockquote))',
  '.r-part:not(:has(*))',
  '.r-part > ul > li > p',
  '.r-part > ol > li > p',
  '.r-part > ul > li > div',
  '.r-part > ol > li > div',
  '.r-part > ul > li > ul > li',
  '.r-part > ol > li > ul > li',
  '.r-part > ul > li > ol > li',
  '.r-part > ol > li > ol > li',
].join(',')

export function countFlowPages(root) {
  if (!root) return []
  const flows = [...root.querySelectorAll('.pg-flow')]
  return flows.map((flow) => {
    // 测量层没有 zoom，getBoundingClientRect 得到的是精确的未缩放列宽
    const colWidth = flow.getBoundingClientRect().width || flow.offsetWidth || 1
    const total = flow.scrollWidth || colWidth
    return Math.max(1, Math.round(total / colWidth))
  })
}

// 单个叶子段落本身超过一整页时，Chromium 会先把它整体挪到下一列再拆，
// 导致上一列留下大片空白。这里把这类段落标记为 is-split（允许在行间断开），
// 让排版引擎从当前列剩余空间直接开始续排。
export function markOversizedLeaves(root) {
  if (!root) return false
  let changed = false
  root.querySelectorAll('.pg-flow').forEach((flow) => {
    const fr = flow.getBoundingClientRect()
    const colW = fr.width || flow.offsetWidth || 1
    flow.querySelectorAll(FLOW_LEAF_SELECTOR).forEach((el) => {
      const cols = new Set()
      for (const r of el.getClientRects()) {
        if (r.width > 1 && r.height > 1) cols.add(Math.round((r.left - fr.left) / colW))
      }
      const split = cols.size > 1
      if (split !== el.classList.contains('is-split')) {
        el.classList.toggle('is-split', split)
        changed = true
      }
    })
  })
  return changed
}

// 把测量层里标记好的 is-split 状态同步到各页的副本（页面重新渲染会丢失 DOM class）
export function syncSplitLeaves(measureRoot, pagesRoot) {
  if (!measureRoot || !pagesRoot) return
  const measureFlows = [...measureRoot.querySelectorAll('.pg-flow')]
  pagesRoot.querySelectorAll('.pg-flow').forEach((pflow, idx) => {
    const mflow = measureFlows[idx % Math.max(1, measureFlows.length)]
    if (!mflow) return
    const mLeaves = [...mflow.querySelectorAll(FLOW_LEAF_SELECTOR)]
    const pLeaves = [...pflow.querySelectorAll(FLOW_LEAF_SELECTOR)]
    if (!pLeaves.length || pLeaves.length !== mLeaves.length) return
    pLeaves.forEach((el, i) => {
      if (mLeaves[i].classList.contains('is-split') !== el.classList.contains('is-split')) {
        el.classList.toggle('is-split', mLeaves[i].classList.contains('is-split'))
      }
    })
  })
}
