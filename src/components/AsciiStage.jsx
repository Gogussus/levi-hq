import { useEffect, useRef, useState } from 'react'

// Dichte ASCII-engine met meerdere scènes en glitch-overgangen.
// Pauzeert buiten beeld en in de achtergrond, lagere framerate op telefoon,
// en toont één stilstaand beeld bij "minder beweging".
const RAMP = " .'`^,:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"
const N = RAMP.length
const CODE = Array.from(RAMP, (c) => c.charCodeAt(0) - 32)
const NAMEN = ['OOG', 'TORUS', 'HORIZON', 'SPECTRUM']
const DUUR = 11000, WISSEL = 750

const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
const vn = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fr = (v) => v - Math.floor(v)

export default function AsciiStage({ className = '' }) {
  const ref = useRef(null)
  const api = useRef({ next() {} })
  const [scene, setScene] = useState(0)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const fps = coarse ? 20 : 30
    let W = 0, H = 0, dpr = 1, cw = 4, ch = 8, cols = 0, rows = 0, asp = 1
    let atlasW = null, atlasR = null, zb = null, lum = null, zred = null, bars = null
    let raf = 0, last = 0, inView = true, lastPtr = -1e9
    let cur = 0, prev = 0, trStart = -1e9, sceneStart = performance.now()
    let mgAt = performance.now() + 3000, mgUntil = 0
    let blinkAt = performance.now() + 2500, blinkStart = -1
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 }
    const S = { t: 0, gx: 0, gy: 0, open: 1 }
    let red = 0
    let SC = 0.8
    const CY = -0.22

    // ── Scène 1: oog ────────────────────────────────────────────────
    const oog = (x, y) => {
      const X = x / SC, Y = (y - CY) / SC
      red = 0
      const ax = X / 1.6
      if (ax > -1 && ax < 1) {
        const k = Math.pow(1 - ax * ax, 0.75)
        const top = -0.66 * S.open * k * (1 - 0.12 * ax), bot = 0.5 * S.open * k
        if (Y > top && Y < bot) {
          const ex = X - S.gx * 0.42, ey = Y - S.gy * 0.16 + 0.02, d = Math.hypot(ex, ey)
          const rI = 0.5, rP = 0.17 + 0.025 * Math.sin(S.t * 0.9)
          const lid = Math.exp(-(Y - top) / 0.16) * 0.45
          const hl = Math.hypot(ex + 0.13, ey + 0.15)
          let I
          if (hl < 0.065 && d < rI) I = 1
          else if (d < rP) { I = 0.02; if (d > rP - 0.04) { I = 0.8; red = 1 } }
          else if (d < rI) {
            const a = Math.atan2(ey, ex), ca = Math.cos(a), sa = Math.sin(a), rr = (d - rP) / (rI - rP)
            const fib = vn(ca * 10 + d * 2, sa * 10) * 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(a * 46 + vn(ca * 4, sa * 4 + d * 6) * 6))
            I = 0.28 + 0.62 * fib + Math.exp(-((rr - 0.3) ** 2) / 0.012) * 0.25
            if (rr > 0.84) I *= 0.25 + (1 - rr) * 3
            if (rr < 0.32 && fib > 0.45) red = 1
            I -= lid * 0.6
          } else {
            I = 0.6 - 0.24 * Math.abs(ax) - lid
            if (Math.abs(ax) > 0.42 && vn(X * 5 + 7, Y * 16) > 0.7) { red = 1; I = 0.32 }
          }
          const edge = Math.min(Y - top, bot - Y)
          if (edge < 0.04) { I = Y < 0 ? 1 : 0.5; red = 0 }
          return Math.min(1, I * 1.3)
        }
        if (Y < 0 && Math.abs(Y - (top - 0.2 - 0.06 * k)) < 0.022) return 0.42
      }
      // Huid: goedkope ruis, alleen dicht bij het oog berekend
      const dd = (X * X) / 2.6 + Y * Y * 1.9
      if (dd > 3.2) return 0
      const n = h2(Math.floor(X * 26), Math.floor(Y * 13 + S.t * 1.5))
      return n > 0.45 ? (0.06 + 0.16 * n) * Math.max(0, 1.25 - dd * 0.4) : 0
    }

    // ── Scène 2: draaiende torus ────────────────────────────────────
    const torusPre = () => {
      zb.fill(0)
      const A = S.t * 0.7 + S.gy * 0.8, B = S.t * 0.4 + S.gx * 0.8
      const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B)
      const K = 1.45 * SC
      for (let th = 0; th < 6.283; th += 0.06) {
        const cT = Math.cos(th), sT = Math.sin(th), h = cT + 2
        for (let ph = 0; ph < 6.283; ph += 0.016) {
          const cP = Math.cos(ph), sP = Math.sin(ph)
          const D = 1 / (sP * h * sA + sT * cA + 5), tt = sP * h * cA - sT * sA
          const x = (cP * h * cB - tt * sB) * D * K, y = (cP * h * sB + tt * cB) * D * K + CY
          const c = ((x / asp + 1) * 0.5 * cols) | 0, r = ((y + 1) * 0.5 * rows) | 0
          if (c < 0 || c >= cols || r < 0 || r >= rows) continue
          const i = r * cols + c
          if (D > zb[i]) {
            zb[i] = D
            lum[i] = cP * cT * sB - cA * cT * sP - sA * sT + cB * (cA * sT - cT * sA * sP)
            zred[i] = Math.cos(ph * 2 - S.t * 1.6) > 0.9 || Math.cos(th * 3 + S.t) > 0.985 ? 1 : 0
          }
        }
      }
    }
    const torus = (x, y, i) => {
      red = 0
      if (zb[i] > 0) { red = zred[i]; return red ? 0.9 : 0.1 + 0.9 * Math.max(0, lum[i] / 1.42) }
      const d = Math.hypot(x, (y - CY) * 1.2)
      return 0.05 + (Math.sin(d * 16 - S.t * 2.4) > 0.93 ? 0.16 / (0.6 + d) : 0) + (h2(i, 3) > 0.992 ? 0.4 : 0)
    }

    // ── Scène 3: horizon met raster ─────────────────────────────────
    const horizon = (x, y, i) => {
      red = 0
      const hz = -0.02, xs = x + S.gx * 0.35
      if (y < hz) {
        const m = (0.3 * vn(xs * 1.3 + 5, 0) + 0.1 * vn(xs * 4.5, 3)) * Math.min(1, Math.abs(x) * 1.1 + 0.15)
        const ym = hz - m
        if (Math.abs(y - ym) < 0.02) return 0.9
        if (y > ym) return fr(xs * 5 + y * 4) < 0.1 || fr(y * 9) < 0.12 ? 0.28 : 0.04
        const sy = y + 0.45, sd = Math.hypot(x, sy)
        if (sd < 0.42) {
          if (sy > -0.05 && Math.sin(sy * 55 - S.t * 2) > 0.25) return 0.03
          red = 1
          return 0.75 + 0.25 * Math.sin(S.t * 1.3)
        }
        if (sd < 0.6) { red = 1; return 0.12 * (0.6 - sd) / 0.18 }
        return h2(i, 1) > 0.985 ? 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(S.t * 2 + i)) : 0.02
      }
      const p = y - hz + 0.001, z = 0.3 / p, wx = xs * z
      if (p < 0.022) { red = 1; return 1 }
      const fx = Math.abs(fr(wx * 1.2) - 0.5), fz = Math.abs(fr(z * 1.5 + S.t * 1.3) - 0.5)
      const fade = Math.min(1, p * 3.2 + 0.18)
      return (fx > 0.5 - Math.min(0.25, 0.04 * z) || fz > 0.5 - Math.min(0.25, 0.06 * z) ? 1 : 0.04) * fade
    }

    // ── Scène 4: spectrum ───────────────────────────────────────────
    const spectrumPre = () => {
      for (let c = 0; c < cols; c++) {
        const b = Math.floor(c / 3), e = 1 - 0.45 * Math.abs((c / cols) * 2 - 1)
        bars[c] = c % 3 === 2 ? 0 : (0.2 + 0.8 * vn(b * 0.33, S.t * 2.2)) * (0.35 + 0.65 * vn(b * 0.07 + 3, S.t * 0.5)) * e * 0.95
      }
    }
    const spectrum = (x, y, i) => {
      red = 0
      const c = i % cols, hb = bars[c] * 1.15, base = 0.08, rowH = 2 / rows
      const yw = -0.62 + 0.1 * Math.sin(x * 7 + S.t * 4) * (0.3 + vn(x * 2, S.t * 1.5)) + 0.04 * Math.sin(x * 23 - S.t * 9)
      if (Math.abs(y - yw) < 0.028) { red = 1; return 1 }
      if (hb > 0) {
        const topY = base - hb
        if (y <= base && y > topY) {
          if (y - topY < rowH * 1.1) { red = 1; return 1 }
          return 0.35 + 0.6 * (base - y) / hb
        }
        if (y > base && y - base < hb * 0.3) return 0.16 * (1 - (y - base) / (hb * 0.3))
      }
      return fr(y * 5 + 0.5) < 0.02 * rows / 10 && c % 2 === 0 ? 0.1 : 0.015
    }

    const SCENES = [{ cell: oog }, { pre: torusPre, cell: torus }, { cell: horizon }, { pre: spectrumPre, cell: spectrum }]

    const draw = (now) => {
      S.t = now / 1000
      if (now - lastPtr > 3500) { ptr.tx = Math.sin(S.t * 0.31) * 0.6; ptr.ty = Math.sin(S.t * 0.23 + 1) * 0.45 }
      ptr.x += (ptr.tx - ptr.x) * 0.08; ptr.y += (ptr.ty - ptr.y) * 0.08
      S.gx = ptr.x; S.gy = ptr.y
      S.open = 1
      if (blinkStart < 0 && now > blinkAt) blinkStart = now
      if (blinkStart >= 0) {
        const p = (now - blinkStart) / 360
        if (p >= 1) { blinkStart = -1; blinkAt = now + 3500 + Math.random() * 5000 } else S.open = 1 - Math.sin(p * Math.PI) * 0.94
      }
      const tr = (now - trStart) / WISSEL, wissel = tr < 1
      if (now > mgAt) { mgUntil = now + 80 + Math.random() * 140; mgAt = now + 2200 + Math.random() * 5200 }
      const g = wissel ? Math.sin(tr * Math.PI) : now < mgUntil ? 0.3 : 0
      const A = SCENES[cur], B = SCENES[prev]
      A.pre?.(); if (wissel) B.pre?.()
      const tick = Math.floor(S.t * 24)

      ctx.clearRect(0, 0, W, H)
      for (let r = 0; r < rows; r++) {
        const y = ((r + 0.5) / rows) * 2 - 1
        let shift = 0, rowRed = false
        if (g > 0) {
          const rs = h2(r * 0.71, tick)
          if (rs < g * 0.4) { shift = Math.round((h2(r + 9, tick) - 0.5) * cols * 0.22 * g); rowRed = rs < g * 0.12 }
        }
        const scan = r & 1 ? 1 : 0.86
        for (let c = 0; c < cols; c++) {
          const cs = c + shift
          if (cs < 0 || cs >= cols) continue
          const x = (((cs + 0.5) / cols) * 2 - 1) * asp, i = r * cols + cs
          const sc = wissel && h2((cs >> 3) * 1.7, (r >> 1) * 2.3 + 5) > tr ? B : A
          let I = sc.cell(x, y, i), rd = red || rowRed
          if (g > 0 && h2(c * 1.3 + tick, r * 0.7) < g * 0.1) { I = h2(c, r + tick); rd = I > 0.6 }
          I *= scan
          if (I < 0.05) continue
          const gl = CODE[I >= 1 ? N - 1 : (I * N) | 0]
          ctx.globalAlpha = rd ? 1 : 0.42 + 0.58 * Math.min(1, I)
          ctx.drawImage(rd ? atlasR : atlasW, gl * cw, 0, cw, ch, c * cw, r * ch, cw, ch)
        }
      }
      ctx.globalAlpha = 1

      // HUD: volgkader
      const px = (x) => ((x / asp + 1) / 2) * W, py = (y) => ((y + 1) / 2) * H
      let bx = px(0), by = py(CY), bw = H * 0.2, txt = ''
      if (cur === 0) { bx = px(S.gx * 0.42 * SC); by = py(CY + (S.gy * 0.16 - 0.02) * SC); bw = H * 0.25 * SC; txt = `DOEL VAST  X${(S.gx * 100) | 0} Y${(S.gy * 100) | 0}` }
      else if (cur === 1) { bw = H * 0.46 * SC; txt = `OBJ-02  ROT ${(S.t * 40 % 360) | 0}°` }
      else if (cur === 2) { by = py(-0.45); bw = H * 0.225; txt = `KOERS ${String(((S.gx * 40 + 360) % 360) | 0).padStart(3, '0')}  SNELHEID 1.3` }
      else { by = py(-0.62); bw = H * 0.07; bx = px(Math.sin(S.t) * asp * 0.5); txt = `PIEK ${(120 + 60 * Math.sin(S.t * 2)) | 0} HZ` }
      const q = bw * 0.28
      ctx.strokeStyle = '#ff2d2d'; ctx.fillStyle = '#ff2d2d'; ctx.lineWidth = Math.max(1, dpr)
      ctx.globalAlpha = wissel ? 0.3 : 0.9
      ctx.beginPath()
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(bx + sx * bw, by + sy * bw - sy * q); ctx.lineTo(bx + sx * bw, by + sy * bw); ctx.lineTo(bx + sx * bw - sx * q, by + sy * bw)
      }
      ctx.stroke()
      ctx.font = `600 ${Math.round(9 * dpr)}px "JetBrains Mono Variable", ui-monospace, monospace`
      ctx.textBaseline = 'top'
      ctx.fillText(txt, bx - bw, by + bw + 5 * dpr)
      ctx.globalAlpha = 1
    }

    const go = (n) => {
      prev = cur; cur = (n + SCENES.length) % SCENES.length
      trStart = performance.now(); sceneStart = trStart
      setScene(cur)
      if (reduce.matches) { trStart = -1e9; draw(performance.now()) }
    }
    api.current.next = () => go(cur + 1)

    const resize = () => {
      const r = cv.getBoundingClientRect()
      if (!r.width) return
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = Math.round(r.width * dpr); H = Math.round(r.height * dpr)
      cv.width = W; cv.height = H
      const fs = r.width < 520 ? 6 : Math.max(7, r.width / 310 / 0.6)
      cw = Math.max(3, Math.round(fs * 0.6 * dpr)); ch = Math.max(6, Math.round(fs * 1.2 * dpr))
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch); asp = (cols * cw) / (rows * ch)
      SC = Math.min(0.78, asp * 0.48)
      const mk = (kleur) => {
        const a = document.createElement('canvas')
        a.width = cw * 95; a.height = ch
        const x = a.getContext('2d')
        x.font = `600 ${fs * dpr}px "JetBrains Mono Variable", ui-monospace, monospace`
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = kleur
        for (let i = 0; i < 95; i++) x.fillText(String.fromCharCode(32 + i), i * cw + cw / 2, ch / 2 + 0.5)
        return a
      }
      atlasW = mk('#ffffff'); atlasR = mk('#ff2d2d')
      zb = new Float32Array(cols * rows); lum = new Float32Array(cols * rows); zred = new Uint8Array(cols * rows); bars = new Float32Array(cols)
      draw(performance.now())
    }

    const frame = (t) => {
      raf = requestAnimationFrame(frame)
      if (t - last < 1000 / fps) return
      last = t
      if (t - sceneStart > DUUR) go(cur + 1)
      draw(t)
    }
    const sync = () => {
      const run = inView && !document.hidden && !reduce.matches
      if (run && !raf) { sceneStart = performance.now(); raf = requestAnimationFrame(frame) }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const onPtr = (e) => {
      const r = cv.getBoundingClientRect()
      ptr.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)))
      ptr.ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.4)) / (window.innerHeight / 2)))
      lastPtr = performance.now()
    }

    const ro = new ResizeObserver(resize); ro.observe(cv)
    const io = new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; sync() }); io.observe(cv)
    document.addEventListener('visibilitychange', sync)
    reduce.addEventListener('change', sync)
    window.addEventListener('pointermove', onPtr, { passive: true })
    window.addEventListener('pointerdown', onPtr, { passive: true })
    document.fonts?.ready.then(resize)
    resize(); sync()
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduce.removeEventListener('change', sync)
      window.removeEventListener('pointermove', onPtr)
      window.removeEventListener('pointerdown', onPtr)
    }
  }, [])

  return (
    <div className={className}>
      <canvas ref={ref} aria-hidden="true" className="stage-canvas absolute inset-0 h-full w-full" />
      <button type="button" onClick={() => api.current.next()} aria-label="Volgende animatie"
        className="absolute inset-0 h-full w-full cursor-crosshair" />
      <div className="pointer-events-none absolute inset-x-3 top-2.5 flex justify-between text-[9px] uppercase tracking-[0.2em] text-flare md:inset-x-4 md:top-3 md:text-[10px] [&>span]:bg-[#050505]/80 [&>span]:px-1.5 [&>span]:py-0.5">
        <span>signaal // {String(scene + 1).padStart(2, '0')}/04 {NAMEN[scene]}</span>
        <span className="text-mute">tik = volgende</span>
      </div>
    </div>
  )
}
