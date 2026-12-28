// A4 分页：先测量连续排版的块高度，再按纸张可用高度把内容装进一页页 A4
// 单位 px（96dpi 下 210mm ≈ 794px，297mm ≈ 1123px）
export const A4_PAGE = { width: 794, height: 1123, safety: 2 }

// 测量隐藏的连续版面：每个 [data-flow] 是一条独立纵向流（单栏、双栏的左右两栏）
// 章节内的每个条目拆成「头部 head」+「若干原子段落 parts」，便于在段落之间断页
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
        let prevBottom = null

        const items = itemEls.map((el, i) => {
          const r = rectOf(el)
          const headEl = el.querySelector(':scope > [data-head]')
          const headRect = headEl ? rectOf(headEl) : null
          const partEls = [...el.querySelectorAll(':scope > [data-part]')]
          let partPrevBottom = headRect ? headRect.bottom : r.top
          const parts = partEls.map((pel) => {
            const pr = rectOf(pel)
            const gapBefore = Math.max(0, pr.top - partPrevBottom)
            partPrevBottom = pr.bottom
            return { h: pr.height, gapBefore }
          })
          const contentBottom = partEls.length
            ? partPrevBottom
            : (headRect ? headRect.bottom : r.bottom)
          const gapBefore = i === 0 ? 0 : Math.max(0, r.top - prevBottom)
          prevBottom = contentBottom
          return {
            headH: headRect ? headRect.height : 0,
            parts,
            h: contentBottom - r.top,
            gapBefore,
          }
        })

        const firstItemTop = itemEls.length ? rectOf(itemEls[0]).top : null
        const lastBottom = itemEls.length ? prevBottom : rect.bottom
        return {
          type: 'section',
          titleH: titleRect ? titleRect.height : 0,
          titleGap: titleRect && firstItemTop != null
            ? Math.max(0, firstItemTop - titleRect.bottom)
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
// 规则：段落（富文本的顶层 <p>/<li> 等）本身不拆开；条目放不下时在段落之间断页，
// 标题与条目头部跟随首段留在当前页，后续段落顺延到下一页（续页不重复标题与条目头部）。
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

  // 同一页上同一章节的多个条目合并进同一个 section 片段，避免重复章节间距
  const addSectionItem = (mb, showTitle, itemFrag) => {
    const last = cur[cur.length - 1]
    if (last && last.kind === 'section' && last.sectionKey === mb.key) {
      last.items.push(itemFrag)
      return
    }
    cur.push({
      kind: 'section',
      sectionKey: mb.key,
      variant: mb.variant,
      compact: mb.compact,
      title: mb.title,
      showTitle,
      items: [itemFrag],
    })
  }

  const makeItemFrag = (mbItem, from, to, showHead, cont) => ({
    kind: 'item',
    key: `${mbItem.key}#${from}-${to}`,
    wrapperClass: mbItem.wrapperClass,
    head: mbItem.head,
    parts: mbItem.parts.slice(from, to),
    showHead,
    cont,
  })

  // 续排时页首段落不保留段前间距
  const partGap = (p, j, startPart, isCont) =>
    ((isCont && j === startPart) ? 0 : p.gapBefore)

  const costFrom = (it, startPart, isCont) => {
    let h = 0
    for (let j = startPart; j < it.parts.length; j++) {
      const p = it.parts[j]
      h += partGap(p, j, startPart, isCont) + p.h
    }
    return h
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
        kind: 'section', sectionKey: mb.key, variant: mb.variant, compact: mb.compact,
        title: mb.title, showTitle: true, items: [],
      })
      continue
    }

    let i = 0
    let first = true
    let startPart = 0

    while (i < m.items.length) {
      const it = m.items[i]
      const mbItem = mb.items[i]
      const isCont = startPart > 0
      const showTitle = first && !isCont
      const titleCost = showTitle ? m.titleH + m.titleGap : 0
      const leadGap = cur.length ? (first ? pendingGap : it.gapBefore) : 0
      const avail = capacity - (cur.length ? y + leadGap : 0)
      const headCost = isCont ? 0 : it.headH
      const wholeCost = titleCost + headCost + costFrom(it, startPart, isCont)

      // 情况 1：整条（或剩余段落）能放进当前页
      if (wholeCost <= avail) {
        y += leadGap + wholeCost
        if (y > capacity) overflow = true
        addSectionItem(mb, showTitle, makeItemFrag(mbItem, startPart, it.parts.length, !isCont, isCont))
        const isLast = i === m.items.length - 1
        pendingGap = isLast ? m.gapAfter : 0
        i++
        startPart = 0
        first = false
        continue
      }

      // 情况 2：当前页已有内容且放不下整条 → 尝试按段落拆分
      if (cur.length > 0) {
        const firstCost = startPart < it.parts.length
          ? partGap(it.parts[startPart], startPart, startPart, isCont) + it.parts[startPart].h
          : Infinity
        if (titleCost + headCost + firstCost > avail) {
          // 连标题/头部 + 第一段都放不下 → 整条换到下一页
          flush()
          continue
        }
        let used = titleCost + headCost
        let j = startPart
        while (j < it.parts.length) {
          const c = partGap(it.parts[j], j, startPart, isCont) + it.parts[j].h
          if (used + c > avail) break
          used += c
          j++
        }
        y += leadGap + used
        addSectionItem(mb, showTitle, makeItemFrag(mbItem, startPart, j, !isCont, isCont))
        first = false
        if (j < it.parts.length) {
          startPart = j
          flush()
        } else {
          const isLast = i === m.items.length - 1
          pendingGap = isLast ? m.gapAfter : 0
          i++
          startPart = 0
        }
        continue
      }

      // 情况 3：当前页为空仍放不下整条 → 按段落尽量填充；单段本身超过整页时允许溢出
      if (startPart < it.parts.length) {
        let used = titleCost + headCost
        let j = startPart
        while (j < it.parts.length) {
          const c = partGap(it.parts[j], j, startPart, isCont) + it.parts[j].h
          if (used + c > capacity) break
          used += c
          j++
        }
        if (j === startPart) {
          used += partGap(it.parts[startPart], startPart, startPart, isCont) + it.parts[startPart].h
          j = startPart + 1
          overflow = true
        }
        y = used
        addSectionItem(mb, showTitle, makeItemFrag(mbItem, startPart, j, !isCont, isCont))
        first = false
        if (j < it.parts.length) {
          startPart = j
          flush()
        } else {
          const isLast = i === m.items.length - 1
          pendingGap = isLast ? m.gapAfter : 0
          i++
          startPart = 0
        }
        continue
      }

      // 只有头部、没有正文段落且单页都放不下
      y = titleCost + headCost
      overflow = true
      addSectionItem(mb, showTitle, makeItemFrag(mbItem, 0, 0, !isCont, isCont))
      const isLast = i === m.items.length - 1
      pendingGap = isLast ? m.gapAfter : 0
      i++
      startPart = 0
      first = false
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
