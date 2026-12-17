import { useEffect, useRef } from 'react'

export default function Snowfall() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width, height, flakes, frame, last
    let visible = true

    function resize() {
      width = canvas.clientWidth
      height = canvas.clientHeight
      const scale = Math.min(devicePixelRatio, 2)
      canvas.width = width * scale
      canvas.height = height * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      const count = Math.min(width < 700 ? 85 : 320, Math.ceil(width * height / 4800))
      flakes = Array.from({ length: count }, () => {
        const depth = Math.random() ** 2
        return {
          x: Math.random() * width, y: Math.random() * height,
          radius: 0.5 + depth * 2.6, speed: 18 + depth * 65 + Math.random() * 12,
          phase: Math.random() * 6.28, alpha: 0.18 + Math.random() * 0.6,
        }
      })
    }

    function draw(now) {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = now / 1000
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#effaff'
      for (const f of flakes) {
        f.y += f.speed * dt
        f.x += (Math.sin(t * 0.6) * 10 + Math.sin(t + f.phase) * 8 - f.speed * 0.24) * dt
        if (f.y > height + 8) {
          f.y = -8
          f.x = Math.random() * width
        }
        if (f.x < -8) f.x = width + 8
        if (f.x > width + 8) f.x = -8
        ctx.globalAlpha = f.alpha * (0.82 + 0.18 * Math.sin(t + f.phase))
        const soft = f.radius > 2
        // Concentric translucent layers soften flakes close to the lens.
        if (soft) ctx.globalAlpha *= 0.18
        for (let i = soft ? 4 : 1; i > 0; i--) {
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.radius * (soft ? i / 2 : 1), 0, Math.PI * 2)
          ctx.fill()
        }
      }
      frame = requestAnimationFrame(draw)
    }

    function sync() {
      cancelAnimationFrame(frame)
      if (document.hidden || reduced.matches || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }

    resize()
    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(canvas)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      sizeObserver.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full motion-reduce:hidden" />
}
