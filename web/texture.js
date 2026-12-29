// Arknights PRTS Acoustic Terminal schematic backdrop.
// Purely decorative, independent of the active track and playback progress.
(() => {
  const canvas = document.getElementById('texture')
  const summary = document.getElementById('deckSummary')
  const ctx = canvas.getContext('2d')
  const tau = Math.PI * 2

  const readVar = (name, fallback) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback

  function stroke(color, alpha, width = 1) {
    ctx.strokeStyle = color
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.stroke()
  }

  function segment(x1, y1, x2, y2) {
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
  }

  function drawGrid(w, h, step, steel, cyan) {
    const shade = ctx.createLinearGradient(0, 0, w, h)
    shade.addColorStop(0, '#0A0D12')
    shade.addColorStop(.48, '#121822')
    shade.addColorStop(1, '#090B0F')
    ctx.globalAlpha = 1
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)

    // Subtle radial illumination behind the orbital schematic
    const glow = ctx.createRadialGradient(w * .28, h * .42, 0, w * .28, h * .42, Math.max(w, h) * .55)
    glow.addColorStop(0, 'rgba(34, 187, 255, 0.055)')
    glow.addColorStop(.5, 'rgba(20, 32, 48, 0.03)')
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)

    // Fine coordinate grid
    ctx.beginPath()
    for (let x = 0; x <= w; x += step) segment(x + .5, 0, x + .5, h)
    for (let y = 0; y <= h; y += step) segment(0, y + .5, w, y + .5)
    stroke(steel, .055, 1)

    // Quarter-step micro-dot matrix
    const sub = step / 4
    ctx.fillStyle = steel
    ctx.globalAlpha = .11
    for (let x = 0; x < w; x += sub) {
      for (let y = 0; y < h; y += sub) {
        ctx.fillRect(x, y, 1, 1)
      }
    }

    // Registration crosshairs at every 2nd major intersection
    ctx.beginPath()
    for (let x = step; x < w; x += step * 2) {
      for (let y = step; y < h; y += step * 2) {
        segment(x - 3.5, y + .5, x + 4.5, y + .5)
        segment(x + .5, y - 3.5, x + .5, y + 4.5)
      }
    }
    stroke(steel, .28, 1)

    // Sparse cyan anchor ticks for tactical depth
    ctx.beginPath()
    for (let x = step * 3; x < w; x += step * 6) {
      for (let y = step * 2; y < h; y += step * 4) {
        segment(x - 5, y + .5, x + 6, y + .5)
        segment(x + .5, y - 5, x + .5, y + 6)
      }
    }
    stroke(cyan, .26, 1)

    // Faint architectural coordinate markers (desktop only)
    if (w >= 900) {
      ctx.save()
      ctx.font = '500 9px "JetBrains Mono", monospace'
      ctx.fillStyle = steel
      ctx.globalAlpha = .16
      ctx.textBaseline = 'top'
      let idx = 1
      for (let x = step; x < w - step; x += step * 2) {
        ctx.fillText(String(idx).padStart(2, '0'), x + 5, 96)
        idx++
      }
      idx = 1
      for (let y = step * 2; y < h - step; y += step * 2) {
        ctx.fillText('R' + String(idx).padStart(2, '0'), 14, y + 4)
        idx++
      }
      ctx.restore()
    }
  }

  function drawReticle(r, steel, cyan, amber) {
    const arc = (radius, start, end, color, alpha, width = 1) => {
      ctx.beginPath()
      ctx.arc(0, 0, radius * r, start * tau, end * tau)
      stroke(color, alpha, width)
    }

    // Orthogonal datum axes
    ctx.beginPath()
    segment(-r * 1.48, 0, r * 1.48, 0)
    segment(0, -r * 1.24, 0, r * 1.24)
    stroke(steel, .16, 1)

    // Concentric calibration rings
    for (const scale of [.42, .74, .94, 1.04]) arc(scale, 0, 1, steel, .15, 1)
    ctx.save()
    ctx.setLineDash([2, 6])
    arc(1.16, 0, 1, steel, .28, 1)
    ctx.restore()

    // Signature Rhodes Island rotated rhombus frame inscribed inside the reticle
    const d = r * .94
    ctx.beginPath()
    ctx.moveTo(0, -d)
    ctx.lineTo(d, 0)
    ctx.lineTo(0, d)
    ctx.lineTo(-d, 0)
    ctx.closePath()
    stroke(steel, .14, 1)

    // Inner cardinal diamond ticks
    ctx.beginPath()
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      segment(dx * d * .9, dy * d * .9, dx * d * 1.04, dy * d * 1.04)
    }
    stroke(cyan, .48, 1.5)

    // Deliberate segmented azimuth arcs
    for (const start of [.04, .54]) {
      arc(1.04, start, start + .11, steel, .55, 1.4)
      arc(1.04, start + .135, start + .185, cyan, .88, 2.2)
      arc(1.04, start + .20, start + .22, amber, .85, 2.2)
      arc(.94, start + .27, start + .35, steel, .34, 1.6)
    }

    // Precision outer tick ring
    ctx.save()
    const ticks = r > 180 ? 180 : 120
    for (let i = 0; i < ticks; i++) {
      const major = i % (ticks / 12) === 0
      const mid = i % 5 === 0
      ctx.beginPath()
      const len = major ? 1.06 : mid ? .965 : .985
      segment(0, -r, 0, -r * len)
      stroke(major ? cyan : steel, major ? .82 : mid ? .36 : .2, major ? 1.8 : 1)
      ctx.rotate(tau / ticks)
    }
    ctx.restore()
  }

  function drawSignal(left, right, r, steel, cyan, amber) {
    const step = Math.max(2, r / 82)
    const xStart = left
    const xEnd = right
    const primary = []
    const secondary = []

    for (let x = xStart; x <= xEnd; x += step) {
      const nx = x / r
      const env = .14 + .72 * Math.exp(-.82 * nx * nx)
      const y1 = env * (.56 * Math.sin(4.1 * nx - .55) + .27 * Math.sin(7.9 * nx + .3) + .12 * Math.sin(13.5 * nx - .8))
      const y2 = env * (.42 * Math.sin(3.6 * nx + .95) + .24 * Math.sin(6.8 * nx - .6) + .09 * Math.sin(11.2 * nx + .4))
      primary.push([x, y1 * r])
      secondary.push([x, y2 * r])
    }

    // Horizontal datum axis extending beyond the reticle
    ctx.beginPath()
    segment(xStart, 0, xEnd, 0)
    stroke(steel, .22, 1)

    // Clean 7-band harmonic envelope (replaces noisy 60-line mesh)
    for (const band of [-.75, -.5, -.25, .25, .5, .75]) {
      ctx.beginPath()
      for (let i = 0; i < primary.length; i++) {
        const [x, y] = primary[i]
        const yy = y * (1 + band * .38) + band * r * .13
        if (i === 0) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      stroke(steel, Math.abs(band) === .25 ? .18 : .09, .85)
    }

    // Precision vertical sample stems
    ctx.beginPath()
    for (let i = 0; i < primary.length; i += 8) {
      const [x, y] = primary[i]
      segment(x, 0, x, y)
    }
    stroke(steel, .14, .8)

    // Secondary phase-shifted reference trace in Tactical Amber
    ctx.beginPath()
    for (let i = 0; i < secondary.length; i++) {
      const [x, y] = secondary[i]
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    stroke(amber, .52, 1.15)

    // Primary crisp acoustic waveform trace in Rhodes Cyan
    ctx.beginPath()
    for (let i = 0; i < primary.length; i++) {
      const [x, y] = primary[i]
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    stroke(cyan, .92, 1.8)

    // Crisp square sample nodes along the primary trace
    ctx.fillStyle = cyan
    ctx.globalAlpha = .95
    for (let i = 0; i < primary.length; i += 28) {
      const [x, y] = primary[i]
      ctx.fillRect(x - 2, y - 2, 4, 4)
    }
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const cyan = readVar('--cyan', '#22BBFF')
    const amber = readVar('--amber', '#F4C61B')
    const steel = '#8FA6BE'

    // Oversample crisp thin hairlines, capped for large displays
    const scale = Math.min(2, Math.sqrt(5000000 / (w * h)))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)

    const coverWidth = summary.offsetWidth
    const compact = coverWidth && getComputedStyle(summary).display === 'flex'
    const cx = compact ? w * .52 : coverWidth ? Math.min(w * .42, summary.offsetLeft + coverWidth * .48) : w * .28
    const cy = compact ? h * .34 : Math.max(h * .35, Math.min(h * .42, h * .58 - w * .13))
    const radius = compact ? Math.min(w * .3, h * .26) : Math.min(w * .19, h * .245)

    drawGrid(w, h, Math.max(48, Math.round(radius / 18) * 4 + 16), steel, cyan)
    ctx.save()
    ctx.translate(cx, cy)
    drawReticle(radius, steel, cyan, amber)
    drawSignal(-cx, w - cx, radius, steel, cyan, amber)
    ctx.restore()

    // Contrast vignette so header, title, and footer always remain sharp
    const fade = ctx.createLinearGradient(0, 0, 0, h)
    fade.addColorStop(0, 'rgba(9, 12, 16, 0.55)')
    fade.addColorStop(.36, 'rgba(9, 12, 16, 0)')
    fade.addColorStop(.78, 'rgba(9, 12, 16, 0.4)')
    fade.addColorStop(1, 'rgba(7, 9, 13, 0.88)')
    ctx.globalAlpha = 1
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, w, h)
  }

  const observer = new ResizeObserver(draw)
  observer.observe(canvas)
  observer.observe(summary)
})()
