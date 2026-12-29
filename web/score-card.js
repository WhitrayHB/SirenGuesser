"use strict"

// The export is drawn from the public score summary only. No DOM screenshots,
// external images, player identifiers or track metadata enter the canvas.
function drawScoreCard(canvas, result) {
  const w = canvas.width = 1080
  const h = canvas.height = 1350
  const c = canvas.getContext('2d')
  const dark = '#111418', paper = '#f6f7f8', signal = '#ffce20'
  const tau = Math.PI * 2
  const font = '"Instrument Sans","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif'
  function rect(x,y,width,height,fill) {
    c.fillStyle=fill
    c.fillRect(x,y,width,height)
  }
  function text(value,x,y,size,weight,color,width,align='left') {
    c.textAlign=align
    c.font=weight+' '+size+'px '+font
    c.fillStyle=color
    c.fillText(String(value),x,y,width)
  }
  function circle(radius,color,line=0) {
    c.beginPath()
    c.arc(0,0,radius,0,tau)
    if(line) {
      c.strokeStyle=color
      c.lineWidth=line
      c.stroke()
    } else {
      c.fillStyle=color
      c.fill()
    }
  }
  function mark(x,y,scale,ink,accent) {
    c.save()
    c.translate(x,y)
    c.scale(scale,scale)
    c.fillStyle=ink
    c.fill(new Path2D('M0 34 20 3h6L6 34zm10 0L30 3h6L16 34zm10 0 11-17 3 6-7 11zM0 37h48v2H0z'))
    c.fillStyle=accent
    c.fill(new Path2D('M33 15l4-6 11 25h-7zm-2 19 4-6 3 6z'))
    c.restore()
  }

  // A cropped record printed directly into the poster. The outer index marks
  // and the yellow label echo the playable deck, independent of its rotation.
  function vinyl() {
    c.save()
    c.translate(982,427)
    circle(347,'#76818d',1)
    for(let i=0;i<180;i++) {
      rect(-1,-348,2,i%15===0?17:7,i%15===0?signal:'#aab4be')
      c.rotate(tau/180)
    }
    circle(321,'#08090c')
    circle(321,'#acb7c0',3)
    for(let r=123;r<315;r+=2.5)circle(r,r%5<1?'#1e2026':'#30343a',1)
    for(const r of [133,166,226,277,309])circle(r,'#07080b',6)
    const sheen=c.createConicGradient(-.7,0,0)
    for(let i=0;i<4;i++) {
      sheen.addColorStop(i/4,'#0d111577')
      sheen.addColorStop((i+.38)/4,'#ccd8e000')
      sheen.addColorStop((i+.56)/4,i%2?'#e0edff55':'#e0edff25')
      sheen.addColorStop((i+.8)/4,'#ccd8e000')
    }
    sheen.addColorStop(1,'#0d111577')
    circle(316,sheen)
    circle(116,'#0b0d10')
    circle(104,signal)
    circle(96,dark,2)
    mark(-33,-72,1.38,dark,dark)
    circle(10,dark)
    circle(5,'#bfc6c9')
    text('SIREN',0,51,36,700,dark,144,'center')
    c.restore()
  }

  const shade=c.createLinearGradient(0,0,w,690)
  shade.addColorStop(0,'#101215')
  shade.addColorStop(1,'#303842')
  rect(0,0,w,h,shade)
  for(let x=0;x<w;x+=64)rect(x,0,1,690,'#b7cce515')
  for(let y=0;y<690;y+=64)rect(0,y,w,1,'#b7cce515')
  for(let x=64;x<w;x+=192) {
    for(let y=64;y<690;y+=192) {
      rect(x-6,y,13,1,'#ffffff40')
      rect(x,y-6,1,13,'#ffffff40')
    }
  }
  vinyl()
  // Restrict the record to the hero area so the date always has a solid ground.
  rect(0,0,w,126,dark)
  mark(64,30,1.55,paper,signal)
  text('SirenGuesser',157,81,48,700,paper,435)
  text(result.dateLabel,1016,78,34,600,'#c7ced5',322,'right')
  rect(64,125,952,2,'#ffffff45')
  text('明日方舟',59,252,85,700,paper,340)
  text('猜歌',405,252,85,700,signal,173)
  text(result.modeLabel+'  /  '+result.bankLabel,64,326,39,600,'#dbe1e7',555)
  rect(64,399,8,36,signal)
  text('本局得分',90,431,36,600,paper,240)
  const score=String(result.total).replace('-','−')
  const max=' / '+result.possible
  c.font='700 198px '+font
  const scoreWidth=Math.min(400,c.measureText(score).width)
  text(score,54,613,198,700,signal,scoreWidth)
  text(max,68+scoreWidth,608,54,600,paper,575-scoreWidth)

  // Show counts and a left-to-right strip in play order. Each song owns one
  // segment regardless of its point ceiling, so a short round is still legible.
  rect(0,684,w,526,paper)
  rect(0,676,w,12,signal)
  const stats=[
    ['完整答对',result.perfect+' / '+result.length+' 首'],
    [result.fromStart?'开头片段':'随机片段',result.seconds+' 秒'],
    ['每题时限',result.limit?result.limit+' 秒':'不限时']
  ]
  stats.forEach(([label,value],i)=>{
    const x=[64,425,766][i]
    if(i)rect(x-46,752,2,124,'#c5c9ce')
    text(label,x,784,35,500,'#464d55',244)
    text(value,x,870,60,700,dark,i===0?288:244)
  })
  rect(64,938,952,2,'#b9c0c6')
  text('逐曲表现',64,1012,39,700,dark,282)
  text('按答题顺序',1016,1010,31,500,'#555d66',400,'right')
  const outcomes=[['全对',signal],['部分得分','#353e49'],['零分','#b7bdc4'],['负分','#d5543a']]
  const counts=[0,0,0,0]
  const n=result.rounds.length
  const gap=n<=20?6:3
  result.rounds.forEach(({score,possible},i)=>{
    const kind=score===possible?0:score>0?1:score===0?2:3
    counts[kind]++
    const left=Math.round(i*(952+gap)/n)
    const right=Math.round((i+1)*(952+gap)/n)-gap
    rect(64+left,1047,right-left,49,outcomes[kind][1])
  })
  const groups=result.mode==='mixed'?4:3
  outcomes.slice(0,groups).forEach(([label,color],i)=>{
    const x=groups===4?[64,278,571,812][i]:[64,403,803][i]
    rect(x,1138,25,25,color)
    text(label+' '+counts[i],x+40,1164,33,600,dark,i===1?244:160)
  })
  rect(0,1210,w,140,dark)
  text('来挑战',64,1293,40,700,signal,132)
  text(result.url.replace(/^https:\/\//,'').replace(/\/$/,''),1016,1291,36,600,paper,755,'right')
}
