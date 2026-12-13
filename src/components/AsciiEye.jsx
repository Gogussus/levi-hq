import { useEffect, useRef } from 'react'

const RAMP = ' .:-=+*#%@'
const ramp = (v) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))]
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

// Levend ASCII-oog. Pauzeert buiten beeld en in de achtergrond, lagere framerate
// op telefoon, en staat stil bij "minder beweging".
export default function AsciiEye({ className = '' }) {
  const ref = useRef(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const fps = coarse ? 16 : 30
    let w = 0, h = 0, cw = 7, ch = 14, cols = 0, rows = 0
    let raf = 0, last = 0, inView = true, lastPtr = -1e9
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 }
    let blinkAt = performance.now() + 2600, blinkStart = -1

    const draw = (t) => {
      const T = t / 1000
      if (t - lastPtr > 3500) {
        ptr.tx = Math.sin(T * 0.31) * 0.55
        ptr.ty = Math.sin(T * 0.23 + 1) * 0.4
      }
      ptr.x += (ptr.tx - ptr.x) * 0.07
      ptr.y += (ptr.ty - ptr.y) * 0.07

      let open = 1
      if (blinkStart < 0 && t > blinkAt) blinkStart = t
      if (blinkStart >= 0) {
        const p = (t - blinkStart) / 380
        if (p >= 1) { blinkStart = -1; blinkAt = t + 4200 + Math.random() * 5000 }
        else open = 1 - Math.sin(p * Math.PI) * 0.93
      }
      open *= 0.95 + 0.05 * Math.sin(T * 0.7)

      const cx = w / 2, cy = h * 0.35
      const W = Math.min(w * 0.45, h * 0.74), H = W * 0.42
      const rI = H * 0.82, rP = rI * 0.4
      const ix = cx + ptr.x * W * 0.3, iy = cy + ptr.y * H * 0.2

      ctx.clearRect(0, 0, w, h)
      const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, rI * 2.4)
      g.addColorStop(0, `rgba(225,6,0,${0.24 * open})`)
      g.addColorStop(0.45, `rgba(225,6,0,${0.09 * open})`)
      g.addColorStop(1, 'rgba(225,6,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      const reds = []
      ctx.fillStyle = '#fff'
      for (let r = 0; r < rows; r++) {
        const py = (r + 0.5) * ch, dy = py - cy
        for (let c = 0; c < cols; c++) {
          const px = (c + 0.5) * cw, dx = px - cx
          const u = dx / W
          let chr = '', a = 0, red = false
          if (u > -1 && u < 1) {
            const k = Math.pow(1 - u * u, 0.85)
            const top = -H * open * k, bot = H * 0.8 * open * k
            if (dy > top - ch * 0.5 && dy < bot + ch * 0.5) {
              const ex = px - ix, ey = py - iy, d = Math.hypot(ex, ey)
              const edge = Math.min(dy - top, bot - dy)
              if (edge < ch * 0.5) { chr = dy < 0 ? '#' : '='; a = dy < 0 ? 0.95 : 0.55 }
              else if (d < rP) {
                if (ex < -rP * 0.15 && ex > -rP * 0.75 && ey < -rP * 0.1 && ey > -rP * 0.8) { chr = '@'; a = 1 }
                else { red = true; chr = ramp(0.8 + 0.2 * Math.sin(T * 1.5 - (d / rP) * 3)); a = 1 }
              } else if (d < rI) {
                const ang = Math.atan2(ey, ex), rr = (d - rP) / (rI - rP)
                let v = 0.5 + 0.5 * Math.sin(ang * 9 + Math.sin(T * 0.25 + d * 0.05) * 2 + rr * 4 - T * 0.4)
                v = 0.3 + 0.7 * v
                if (rr > 0.8) { red = true; chr = '#'; a = 0.9 }
                else { chr = ramp(v); a = 0.3 + 0.7 * v }
              } else {
                const n = hash(c, r)
                chr = n > 0.62 ? '.' : n > 0.38 ? ':' : ''
                a = 0.14 + 0.12 * Math.min(1, edge / (H * 0.5))
              }
            }
          }
          if (!chr && a === 0) {
            const dist = Math.hypot(dx / W, dy / (H * 1.25))
            const v = Math.sin(dist * 9 - T * 0.8 + hash(c, r) * 0.9)
            if (v > 0.7) {
              chr = v > 0.94 ? '+' : v > 0.84 ? ':' : '.'
              a = (0.06 + 0.2 * ((v - 0.7) / 0.3)) / (0.6 + dist * 0.7)
            }
          }
          if (!chr) continue
          if (red) reds.push(chr, px, py, a)
          else { ctx.globalAlpha = a; ctx.fillText(chr, px, py) }
        }
      }
      ctx.fillStyle = '#ff2d2d'
      if (!coarse) { ctx.shadowColor = '#e10600'; ctx.shadowBlur = 9 }
      for (let i = 0; i < reds.length; i += 4) { ctx.globalAlpha = reds[i + 3]; ctx.fillText(reds[i], reds[i + 1], reds[i + 2]) }
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1
    }

    const resize = () => {
      const r = cv.getBoundingClientRect()
      if (!r.width) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = r.width; h = r.height
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const fs = w < 520 ? 10 : 12
      ctx.font = `500 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      cw = fs * 0.62; ch = fs * 1.2
      cols = Math.ceil(w / cw); rows = Math.ceil(h / ch)
      draw(performance.now())
    }

    const frame = (t) => {
      raf = requestAnimationFrame(frame)
      if (t - last < 1000 / fps) return
      last = t
      draw(t)
    }
    const sync = () => {
      const run = inView && !document.hidden && !reduce.matches
      if (run && !raf) raf = requestAnimationFrame(frame)
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const onPtr = (e) => {
      const r = cv.getBoundingClientRect()
      ptr.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)))
      ptr.ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.35)) / (window.innerHeight / 2)))
      lastPtr = performance.now()
    }

    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync() })
    io.observe(cv)
    document.addEventListener('visibilitychange', sync)
    reduce.addEventListener('change', sync)
    window.addEventListener('pointermove', onPtr, { passive: true })
    window.addEventListener('pointerdown', onPtr, { passive: true })
    document.fonts?.ready.then(resize)
    resize()
    sync()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduce.removeEventListener('change', sync)
      window.removeEventListener('pointermove', onPtr)
      window.removeEventListener('pointerdown', onPtr)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className={className} />
}
