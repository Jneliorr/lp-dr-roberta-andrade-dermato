import { createLayer, type Placement } from './arcGL'

export const wrap = (n: number, count: number) => ((n % count) + count) % count

export function setupArc(root: HTMLElement, count: number, onSelect: (index: number) => void, bend = 1) {
  const buttons = [...root.querySelectorAll('button')]
  const slots = buttons.length
  const positions: Placement[] = buttons.map(button => ({
    image: button.querySelector('img')!, x: 0, y: 0, angle: 0, visible: false
  }))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0, height = 0, cardWidth = 0, cardHeight = 0, step = 0, radius = 0
  let center = 0, target = 0, frame = 0, snapTimer = 0
  let canvas: HTMLCanvasElement | undefined
  let layer: ReturnType<typeof createLayer> | undefined
  let near = false, disposed = false, loading = false

  function fallback() {
    canvas?.removeEventListener('webglcontextlost', fallback)
    canvas?.remove()
    canvas = undefined
    positions.forEach(p => { p.image.style.opacity = '1' })
    layer?.dispose()
    layer = undefined
  }

  function paint(speed = 0) {
    positions.forEach((item, i) => {
      const distance = wrap(i - center + slots / 2, slots) - slots / 2
      const angle = distance * step / radius
      item.x = radius * Math.sin(angle)
      item.y = Math.sign(bend) * radius * (1 - Math.cos(angle)) - height * .065
      item.angle = Math.sign(bend) * angle
      item.visible = Math.abs(angle) < Math.PI / 2 &&
        Math.abs(item.x) < width / 2 + (cardWidth * Math.cos(angle) + cardHeight * Math.abs(Math.sin(angle))) / 2
      const button = buttons[i]
      button.hidden = !item.visible
      button.tabIndex = i === wrap(Math.round(target), slots) ? 0 : -1
      if (item.visible) {
        button.style.transform = `translate(-50%, -50%) translate(${item.x}px, ${item.y}px) rotate(${item.angle}rad)`
      }
    })
    try { layer?.draw(positions, cardWidth, cardHeight, speed) } catch { fallback() }
  }

  function resize() {
    width = root.clientWidth
    height = root.clientHeight
    const card = buttons.find(button => !button.hidden) ?? buttons[0]
    cardWidth = card.offsetWidth
    cardHeight = card.offsetHeight
    step = cardWidth + Math.max(18, cardWidth * .105)
    radius = step * 4.9 / Math.abs(bend)
    layer?.resize(width, height)
    paint()
  }

  async function enhance() {
    if (location.protocol === 'file:' || motion.matches || !near || loading || layer) return
    loading = true
    try {
      const ogl = await import('ogl')
      if (disposed || !near || motion.matches) return
      canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden','true')
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false, depth: false })) {
        fallback()
        return
      }
      canvas.addEventListener('webglcontextlost', fallback)
      layer = createLayer(ogl, canvas, slots)
      root.prepend(canvas)
      resize()
    } catch { fallback() } finally { loading = false }
  }

  function animate() {
    const diff = target - center
    const speed = diff * .19
    if (motion.matches || Math.abs(diff) < .003) {
      center = target = wrap(target, slots)
      paint()
      frame = 0
      return
    }
    center += speed
    paint(speed)
    frame = requestAnimationFrame(animate)
  }

  function go(next: number, focus = false) {
    clearTimeout(snapTimer)
    cancelAnimationFrame(frame)
    target = Math.round(next)
    onSelect(wrap(target, count))
    const button = buttons[wrap(target, slots)]
    if (button.hidden) center = target
    animate()
    if (focus) {
      button.focus({ preventScroll: true })
    }
  }
  function advance(direction: number, focus = false) {
    go(Math.round(target) + direction, focus)
  }

  let last = -Infinity, direction = 0, total = 0, gestureStart = 0, locked = false, steps = 0
  function wheel(event: WheelEvent) {
    if (event.ctrlKey || count < 2) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1
    if (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      const now = performance.now()
      const sign = Math.sign(event.deltaY)
      const pause = now - last
      if (pause > 300 || sign !== direction) {
        gestureStart = now
        steps = 0
      }
      if (pause > 100 || sign !== direction) {
        total = 0
        locked = false
      }
      last = now
      direction = sign
      const index = wrap(Math.round(target), count)
      if ((sign < 0 && index === 0) || (sign > 0 && index === count - 1) ||
        steps >= 3 || now - gestureStart > 650) return
      event.preventDefault()
      if (locked) return
      total += Math.abs(event.deltaY) * unit
      if (event.deltaMode === 0 && total < 32) return
      locked = true
      steps++
      advance(sign, root.contains(document.activeElement))
    } else {
      const delta = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX
      if (!delta) return
      event.preventDefault()
      clearTimeout(snapTimer)
      cancelAnimationFrame(frame)
      const speed = delta * unit / step
      center += speed
      target = center
      paint(speed)
      onSelect(wrap(Math.round(center), count))
      snapTimer = window.setTimeout(() => go(center, root.contains(document.activeElement)), 160)
    }
  }

  let drag: { id: number, start: number, y: number, origin: number, dragged: boolean } | undefined
  let suppressClick = false
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return
    suppressClick = false
    drag = { id: e.pointerId, start: e.clientX, y: e.clientY, origin: center, dragged: false }
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || count < 2) return
    const dx = drag.start - e.clientX
    if (!drag.dragged) {
      if (Math.abs(dx) <= 5 || Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return
      drag.dragged = true
      suppressClick = true
      root.setPointerCapture(e.pointerId)
      cancelAnimationFrame(frame)
      clearTimeout(snapTimer)
    }
    const next = drag.origin + dx / step
    const speed = next - center
    center = next
    target = center
    paint(speed)
    onSelect(wrap(Math.round(center), count))
  }
  function up(e: PointerEvent) {
    // A touch starts captured by the button. Its loss bubbles when the arc takes over.
    if (e.type === 'lostpointercapture' && e.target !== root) return
    if (!drag || e.pointerId !== drag.id) return
    const { dragged, origin } = drag
    drag = undefined
    if (!dragged) return
    const delta = center - origin
    const amount = Math.abs(delta) > .18 ? Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta))) : 0
    go(Math.round(origin) + amount, root.contains(document.activeElement))
  }
  function click(e: MouseEvent) {
    if (suppressClick && e.detail) {
      e.preventDefault()
      e.stopPropagation()
    }
    suppressClick = false
  }
  function keydown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    advance(e.key === 'ArrowLeft' ? -1 : 1, true)
  }
  function handleMotion() {
    fallback()
    go(target)
    void enhance()
  }
  function loaded() { paint() }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(root)
  const observer = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    if (near) void enhance()
  }, { rootMargin: '250px' })
  observer.observe(root)
  const controller = new AbortController()
  const { signal } = controller
  root.addEventListener('wheel', wheel, { signal, passive: false })
  root.addEventListener('pointerdown', down, { signal })
  root.addEventListener('pointermove', move, { signal })
  root.addEventListener('pointerup', up, { signal })
  root.addEventListener('pointercancel', up, { signal })
  root.addEventListener('lostpointercapture', up, { signal })
  root.addEventListener('click', click, { signal, capture: true })
  root.addEventListener('keydown', keydown, { signal })
  motion.addEventListener('change', handleMotion, { signal })
  positions.forEach(p => p.image.addEventListener('load', loaded, { signal }))
  resize()
  return {
    advance,
    centerPhoto(slot: number) {
      const distance = wrap(slot - center + slots / 2, slots) - slots / 2
      go(center + distance)
    },
    dispose() {
      disposed = true
      controller.abort()
      clearTimeout(snapTimer)
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      observer.disconnect()
      fallback()
    }
  }
}
