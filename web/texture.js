// The scope is decorative, independent of the track and playback progress.
// Resize the texture with the viewport and the space above the title.
(() => {
  const canvas = document.getElementById('texture')
  const summary = document.getElementById('deckSummary')
  const ctx = canvas.getContext('2d')
  const tau = Math.PI * 2
  const yellow = getComputedStyle(document.documentElement).getPropertyValue('--signal').trim()
  const silver = '#c1d4e4'

  function stroke(color, alpha, width = 1) {
    ctx.strokeStyle = color
    ctx.globalAlpha = alpha
    ctx.lineWidth = width
    ctx.stroke()
  }
  function segment(x1,y1,x2,y2) {
    ctx.moveTo(x1,y1)
    ctx.lineTo(x2,y2)
  }
  function grid(w,h,step) {
    const shade = ctx.createLinearGradient(0,0,w,h)
    shade.addColorStop(0, '#101317')
    shade.addColorStop(.5, '#20262d')
    shade.addColorStop(1, '#0b0d11')
    ctx.fillStyle = shade
    ctx.fillRect(0,0,w,h)
    ctx.beginPath()
    for(let x=0;x<w;x+=step)segment(x,0,x,h)
    for(let y=0;y<h;y+=step)segment(0,y,w,y)
    stroke(silver,.08)
    // Point grid with registration crosses at every other major intersection.
    ctx.fillStyle = silver
    ctx.globalAlpha = .2
    for(let x=0;x<w;x+=step/4) {
      for(let y=0;y<h;y+=step/4)ctx.fillRect(x,y,1.15,1.15)
    }
    ctx.beginPath()
    for(let x=step;x<w;x+=2*step) {
      for(let y=step;y<h;y+=2*step) {
        segment(x-3,y,x+3,y)
        segment(x,y-3,x,y+3)
      }
    }
    stroke(silver,.45)
  }
  function scope(r) {
    function arc(radius, start, end, color, alpha, width) {
      ctx.beginPath()
      ctx.arc(0,0,radius*r,start*tau,end*tau)
      stroke(color,alpha,width)
    }
    ctx.beginPath()
    segment(-r*1.6,0,r*1.6,0)
    segment(0,-r*1.14,0,r*1.14)
    stroke(silver,.24)
    for(const scale of [.4,.7,.95,1.025])arc(scale,0,1,silver,.18)
    ctx.setLineDash([2,5])
    arc(1.13,0,1,silver,.44)
    ctx.setLineDash([])
    for(const start of [.06,.56]) {
      arc(1.025,start,start+.114,silver,.75,1.5)
      arc(1.025,start+.145,start+.18,yellow,.94,2.5)
      arc(.95,start+.23,start+.31,silver,.42,2)
    }
    ctx.save()
    const ticks = r>180 ? 240 : 120
    for(let i=0;i<ticks;i++) {
      const major=i%(ticks/12)===0
      ctx.beginPath()
      const length = major ? 1.054 : i%5===0 ? .965 : .985
      segment(0,-r,0,-r*length)
      stroke(major ? yellow : silver,major ? .95 : .45,major ? 2 : 1)
      ctx.rotate(tau/ticks)
    }
    ctx.restore()
  }

  // Sample phase-shifted curves and join their vertices to form a fine mesh.
  function mesh(left,right,r) {
    const bands = r>160 ? 60 : 38
    const step = 1/64
    const x0 = Math.floor(left/r/step)*step
    const x1 = right/r+step
    const nodes = []
    for(let x=x0;x<x1;x+=step) {
      const gain = .16 + .7*Math.exp(-.95*x*x)
      const column = []
      for(let i=0;i<=bands;i++) {
        const z = i/bands-.5
        const u = x+z*.55
        const y = gain * (.52*Math.sin(4.2*u-.6) + .25*Math.sin(7.3*u-.2+z*1.6)
          + .11*Math.sin(12*u+z*2.8)) + z*(.54+.18*Math.cos(5*x))
        column.push(y*r)
      }
      nodes.push(column)
    }
    const light = ctx.createLinearGradient(-r*2,0,r*2,0)
    light.addColorStop(0,'#7992a6')
    light.addColorStop(.45,'#edf6ff')
    light.addColorStop(1,'#627d8f')
    for(let i=0;i<=bands;i++) {
      ctx.beginPath()
      nodes.forEach((column,j)=>ctx.lineTo((x0+step*j)*r,column[i]))
      stroke(light,.13+.49*(1-i/bands),i%6===0?1:.65)
    }
    ctx.beginPath()
    nodes.forEach((column,j)=>{
      if(j%3===0)segment((x0+step*j)*r,column[0],(x0+step*j)*r,column[bands])
    })
    stroke(silver,.13,.8)
    const trace = Math.round(bands*.32)
    ctx.beginPath()
    nodes.forEach((column,j)=>ctx.lineTo((x0+step*j)*r,column[trace]))
    stroke(yellow,.98,1.7)
    ctx.fillStyle=yellow
    nodes.forEach((column,j)=>{
      if(j%24===0)ctx.fillRect((x0+step*j)*r-2,column[trace]-2,4,4)
    })
  }

  function draw() {
    const w=canvas.clientWidth, h=canvas.clientHeight
    if(!w||!h)return
    // Oversample thin contours, limiting the backing store on large displays.
    const scale=Math.min(2,Math.sqrt(5000000/(w*h)))
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    ctx.scale(scale,scale)
    const coverWidth=summary.offsetWidth
    const compact=coverWidth && getComputedStyle(summary).display==='flex'
    const cx=compact ? w*.58 : coverWidth ? summary.offsetLeft+coverWidth/2 : w*.27
    const cy=compact ? h*.445 : Math.max(h*.36, Math.min(h*.44, h*.62-w*.16))
    const radius=compact ? Math.min(w*.35,h*.335) : Math.min(w*.19,h*.245)
    grid(w,h,Math.round(radius/20)*4+16)
    ctx.translate(cx,cy)
    scope(radius)
    mesh(-cx,w-cx,radius)
    const fade=ctx.createLinearGradient(0,-cy,0,h-cy)
    fade.addColorStop(0,'#090c1070')
    fade.addColorStop(.37,'#090c1000')
    fade.addColorStop(1,'#07090ce0')
    ctx.fillStyle=fade
    ctx.globalAlpha=1
    ctx.fillRect(-cx,-cy,w,h)
  }
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  observer.observe(summary)
})()
