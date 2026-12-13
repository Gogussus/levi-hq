import { useEffect, useRef } from 'react'

const TEKENS = '01<>/\\{}[]#*+=:.'

// Heel zacht dwarrelende tekens op de achtergrond (12 fps, pauzeert in de achtergrond).
export default function AsciiDrift() {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0, h = 0, raf = 0, last = 0, ps = []

    const maak = (overal) => ({
      x: Math.random() * w,
      y: overal ? Math.random() * h : -20,
      v: 5 + Math.random() * 11,
      a: 0.04 + Math.random() * 0.08,
      c: TEKENS[(Math.random() * TEKENS.length) | 0],
      f: Math.random() * 6.28,
      rood: Math.random() < 0.08,
    })
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h)
      for (const p of ps) {
        ctx.globalAlpha = p.a
        ctx.fillStyle = p.rood ? '#ff2d2d' : '#fff'
        ctx.fillText(p.c, p.x + Math.sin(t / 2600 + p.f) * 8, p.y)
      }
      ctx.globalAlpha = 1
    }
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth; h = window.innerHeight
      cv.width = w * dpr; cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.font = '12px "JetBrains Mono Variable", ui-monospace, monospace'
      ps = Array.from({ length: Math.min(70, Math.round((w * h) / 24000)) }, () => maak(true))
      draw(performance.now())
    }
    const frame = (t) => {
      raf = requestAnimationFrame(frame)
      const dt = t - last
      if (dt < 83) return
      last = t
      const s = Math.min(dt, 200) / 1000
      for (let i = 0; i < ps.length; i++) {
        ps[i].y += ps[i].v * s
        if (ps[i].y > h + 20) ps[i] = maak(false)
      }
      draw(t)
    }
    const sync = () => {
      const run = !document.hidden && !reduce.matches
      if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', sync)
    reduce.addEventListener('change', sync)
    resize(); sync()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', sync)
      reduce.removeEventListener('change', sync)
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}
