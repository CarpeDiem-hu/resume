// A4 分页：先测量连续排版的块高度，再按纸张可用高度把内容装进一页页 A4
// 单位 px（96dpi 下 210mm ≈ 794px，297mm ≈ 1123px）
export const A4_PAGE = { width: 794, height: 1123, safety: 2 }

// 测量隐藏的连续版面：每个 [data-flow] 是一条独立纵向流（单栏、双栏的左右两栏）
// 返回每条流的可用高度 capacity 与块的高度信息
export function measureSheet(root) {
  if (!root) return []
  const flows = [...root.querySelectorAll('[data-flow]')]
  return flows.map((container) => {
    const cs = getComputedStyle(container)
    const padTop = parseFloat(cs.paddingTop) || 0
    const padBottom = parseFloat(cs.paddingBottom) || 0
    const capacity = A4_PAGE.height - padTop - padBottom - A4_PAGE.safety
    const children = [...container.children]
    const rectOf = (el) => el.getBoundingClientRect()

    const blocks = children.map((child, idx) => {
      const rect = rectOf(child)
      const next = children[idx + 1]
      const nextTop = next ? rectOf(next).top : null

      if (child.classList.contains('r-section')) {
        const titleEl = child.querySelector(':scope > .r-section-title')
        const bodyEl = child.querySelector(':scope > .r-section-body')
        const itemEls = bodyEl ? [...bodyEl.children] : []
        const titleRect = titleEl ? rectOf(titleEl) : null
        const items = itemEls.map((el, i) => {
          const r = rectOf(el)
          const prev = i > 0 ? rectOf(itemEls[i - 1]) : null
          return { h: r.height, gapBefore: prev ? Math.max(0, r.top - prev.bottom) : 0 }
        })
        const lastBottom = itemEls.length
          ? rectOf(itemEls[itemEls.length - 1]).bottom
          : rect.bottom
        return {
          type: 'section',
          titleH: titleRect ? titleRect.height : 0,
          titleGap: titleRect && itemEls.length
            ? Math.max(0, rectOf(itemEls[0]).top - titleRect.bottom)
            : 0,
          items,
          gapAfter: nextTop != null ? Math.max(0, nextTop - lastBottom) : 0,
        }
      }

      return {
        type: 'atom',
        h: rect.height,
        gapAfter: nextTop != null ? Math.max(0, nextTop - rect.bottom) : 0,
      }
    })
    return { capacity, blocks }
  })
}

// 把一条流切成一页页片段
// 规则：整条条目尽量不拆；标题不单独留在页尾；放不下时换页，必要时把章节按条目拆分续排
function paginateFlow(flow, modelBlocks) {
  const capacity = flow.capacity
  const pages = []
  let cur = []
  let y = 0
  let pendingGap = 0
  let overflow = false

  const flush = () => {
    if (!cur.length) return
    pages.push({ fragments: cur, overflow })
    cur = []
    y = 0
    pendingGap = 0
    overflow = false
  }

  for (let bi = 0; bi < modelBlocks.length; bi++) {
    const mb = modelBlocks[bi]
    const m = flow.blocks[bi]
    if (!mb || !m) break

    if (m.type === 'atom') {
      if (cur.length && y + pendingGap + m.h > capacity) flush()
      y += (cur.length ? pendingGap : 0) + m.h
      if (y > capacity) overflow = true
      pendingGap = m.gapAfter
      cur.push({ kind: 'atom', node: mb.node })
      continue
    }

    // 只有标题、没有条目的章节
    if (!m.items.length) {
      if (cur.length && y + pendingGap + m.titleH > capacity) flush()
      y += (cur.length ? pendingGap : 0) + m.titleH
      if (y > capacity) overflow = true
      pendingGap = m.gapAfter
      cur.push({
        kind: 'section', variant: mb.variant, compact: mb.compact,
        title: mb.title, showTitle: true, items: [],
      })
      continue
    }

    let i = 0
    let first = true
    while (i < m.items.length) {
      const showTitle = first
      const titleCost = showTitle ? m.titleH + m.titleGap : 0
      const firstH = m.items[i].h

      // 标题 + 首个条目放不下当前页剩余空间时换页
      if (cur.length && y + pendingGap + titleCost + firstH > capacity) {
        flush()
        continue
      }

      const frag = {
        kind: 'section', variant: mb.variant, compact: mb.compact,
        title: mb.title, showTitle, items: [],
      }
      let fragH = titleCost

      while (i < m.items.length) {
        const it = m.items[i]
        const need = (frag.items.length ? it.gapBefore : 0) + it.h
        const pageGap = cur.length ? pendingGap : 0
        if (frag.items.length && y + pageGap + fragH + need > capacity) break
        fragH += need
        frag.items.push(mb.items[i])
        i++
      }

      const isLast = i >= m.items.length
      y += (cur.length ? pendingGap : 0) + fragH
      if (y > capacity) overflow = true
      pendingGap = isLast ? m.gapAfter : 0
      cur.push(frag)
      first = false
      if (!isLast) flush()
    }
  }

  flush()
  if (!pages.length) pages.push({ fragments: [], overflow: false })
  return pages
}

// 合并各条流的分页结果：第 n 页由每条流的第 n 段拼成
export function paginateSheet(measuredFlows, model) {
  const flowPages = model.flows.map((flow, fi) => {
    const measured = measuredFlows[fi]
    return paginateFlow(
      measured || { capacity: A4_PAGE.height, blocks: [] },
      flow.blocks,
    )
  })
  const count = Math.max(1, ...flowPages.map((p) => p.length))
  const pages = []
  for (let i = 0; i < count; i++) {
    pages.push({
      flows: flowPages.map((fp) => (fp[i] ? fp[i].fragments : [])),
      overflow: flowPages.some((fp) => Boolean(fp[i]?.overflow)),
    })
  }
  return pages
}
