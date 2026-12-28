import { useLayoutEffect, useRef } from 'react'

// FLIP 列表重排动画：记录上一次位置，在顺序变化后平滑过渡到新位置
export function useFlipReorder(containerRef, key, attr = 'data-flip-id') {
  const prevTops = useRef(new Map())
  const timerRef = useRef(null)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const nodes = container.querySelectorAll(`[${attr}]`)
    const nextTops = new Map()
    const moves = []

    nodes.forEach((node) => {
      const top = node.getBoundingClientRect().top
      const id = node.getAttribute(attr)
      nextTops.set(id, top)
      const prev = prevTops.current.get(id)
      if (prev !== undefined && Math.abs(prev - top) > 1) {
        moves.push({ node, delta: prev - top })
      }
    })

    const hadPrev = prevTops.current.size > 0
    prevTops.current = nextTops
    if (!moves.length || !hadPrev) return

    clearTimeout(timerRef.current)
    moves.forEach(({ node, delta }) => {
      node.style.transition = 'none'
      node.style.transform = `translateY(${delta}px)`
      node.style.zIndex = '3'
    })

    const raf = requestAnimationFrame(() => {
      moves.forEach(({ node }) => {
        node.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)'
        node.style.transform = ''
      })
      timerRef.current = setTimeout(() => {
        moves.forEach(({ node }) => {
          node.style.transition = ''
          node.style.zIndex = ''
        })
      }, 260)
    })

    return () => cancelAnimationFrame(raf)
  }, [containerRef, key, attr])
}
