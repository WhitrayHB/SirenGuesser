"use strict"

// The export is drawn from the public score summary only. No DOM screenshots,
// external images, player identifiers or track metadata enter the canvas.
function drawScoreCard(canvas, result) {
  const w = canvas.width = 1080
  const h = canvas.height = 1350
  const c = canvas.getContext('2d')
  const voidDark = '#0A0D12', dark = '#0F131A', paper = '#EFF2F6', cyan = '#22BBFF', amber = '#F4C61B', red = '#E5453A'
  const tau = Math.PI * 2
  const font = '"Barlow","Noto Sans SC","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif'
  const display = '"Barlow Condensed","Barlow","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'
  const mono = '"JetBrains Mono","Barlow",monospace'

  function rect(x,y,width,height,fill) {
    c.fillStyle=fill
    c.fillRect(x,y,width,height)
  }
  function text(value,x,y,size,weight,color,width,align='left',family=font) {
    c.textAlign=align
    c.font=weight+' '+size+'px '+family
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
  function mark(x,y,scale,ink,accent,base) {
    c.save()
    c.translate(x,y)
    c.scale(scale,scale)
    c.fillStyle=ink
    c.fill(new Path2D('M2 33 19 4h6L8 33zm11 0L30 4h6L19 33z'))
    c.fillStyle=accent
    c.fill(new Path2D('M24 33 34 15l9 18h-6.5l-2.5-6-3.5 6z'))
    c.fillStyle=base
    c.fillRect(2,37,30,3)
    c.fillStyle=accent
    c.fillRect(35,37,8,3)
    c.restore()
  }

  // Cropped Monster Siren vinyl disc with cyan azimuth ticks & amber label
  function vinyl() {
    c.save()
    c.translate(986,430)
    circle(352,'rgba(143,166,190,0.45)',1.2)
    for(let i=0;i<180;i++) {
      const major=i%15===0
      rect(-1,-352,2,major?18:7,major?cyan:'rgba(180,198,216,0.58)')
      c.rotate(tau/180)
    }
    circle(324,'#06080B')
    circle(324,'#98A6B8',2.5)
    for(let r=123;r<317;r+=2.5)circle(r,r%5<1?'#1B2028':'#2B323D',1)
    for(const r of [133,166,226,277,309])circle(r,'#07090C',6)
    const sheen=c.createConicGradient(-.7,0,0)
    for(let i=0;i<4;i++) {
      sheen.addColorStop(i/4,'rgba(12,16,22,0.5)')
      sheen.addColorStop((i+.38)/4,'rgba(200,218,236,0)')
      sheen.addColorStop((i+.56)/4,i%2?'rgba(224,238,255,0.3)':'rgba(224,238,255,0.14)')
      sheen.addColorStop((i+.8)/4,'rgba(200,218,236,0)')
    }
    sheen.addColorStop(1,'rgba(12,16,22,0.5)')
    circle(318,sheen)
    circle(116,'#090C10')
    circle(104,amber)
    circle(96,voidDark,2)
    mark(-33,-71,1.38,voidDark,voidDark,voidDark)
    circle(10,voidDark)
    circle(5,'#BFC8D2')
    text('SIREN',0,53,42,700,voidDark,144,'center',display)
    c.restore()
  }

  const shade=c.createLinearGradient(0,0,w,690)
  shade.addColorStop(0,'#0B0E13')
  shade.addColorStop(1,'#17202C')
  rect(0,0,w,h,shade)
  for(let x=0;x<w;x+=64)rect(x,0,1,690,'rgba(143,166,190,0.08)')
  for(let y=0;y<690;y+=64)rect(0,y,w,1,'rgba(143,166,190,0.08)')
  for(let x=64;x<w;x+=192) {
    for(let y=64;y<690;y+=192) {
      rect(x-6,y,13,1,'rgba(34,187,255,0.38)')
      rect(x,y-6,1,13,'rgba(34,187,255,0.38)')
    }
  }
  vinyl()

  // Solid obsidian top header bar
  rect(0,0,w,126,voidDark)
  rect(0,0,w,4,cyan)
  mark(64,34,1.5,paper,cyan,amber)
  text('SirenGuesser',154,82,46,700,paper,435,'left',font)
  text('PRTS // REPORT',474,77,20,600,'#8A97A8',210,'left',mono)
  text(result.dateLabel,1016,78,30,500,'#A8B4C4',322,'right',mono)
  rect(64,125,952,1,'rgba(255,255,255,0.16)')

  text('明日方舟',59,252,86,700,paper,348,'left',font)
  text('猜歌',408,252,86,700,cyan,178,'left',font)
  text(result.modeLabel+'  //  '+result.bankLabel,64,322,36,600,'#CBD4E0',560,'left',font)

  // Geometric Rhodes diamond bullet before score label
  c.save()
  c.translate(74,416)
  c.rotate(Math.PI/4)
  rect(-9,-9,18,18,cyan)
  c.restore()
  text('本局得分',104,429,34,600,paper,240,'left',font)
  const score=String(result.total).replace('-','−')
  const max=' / '+result.possible
  c.font='700 212px '+display
  const scoreWidth=Math.min(400,c.measureText(score).width)
  text(score,58,618,212,700,amber,scoreWidth,'left',display)
  text(max,74+scoreWidth,610,54,600,paper,565-scoreWidth,'left',display)

  // Bone-white Arknights debriefing slab
  rect(0,684,w,526,paper)
  rect(0,678,w,6,cyan)
  const stats=[
    ['完整答对',result.perfect+' / '+result.length+' 首'],
    [result.fromStart?'开头片段':'随机片段',result.seconds+' 秒'],
    ['每题时限',result.limit?result.limit+' 秒':'不限时']
  ]
  stats.forEach(([label,value],i)=>{
    const x=[64,425,766][i]
    if(i)rect(x-46,752,1.5,124,'#C2CAD4')
    text(label,x,784,32,500,'#4B5563',244,'left',font)
    text(value,x,872,62,700,voidDark,i===0?290:244,'left',display)
  })
  rect(64,938,952,1.5,'#C2CAD4')
  text('逐曲表现',64,1010,36,700,voidDark,282,'left',font)
  text('按答题顺序',1016,1008,28,500,'#525D6C',400,'right',font)
  const outcomes=[['全对',cyan],['部分得分',amber],['零分','#B6C0CC'],['负分',red]]
  const counts=[0,0,0,0]
  const n=result.rounds.length
  const gap=n<=20?6:3
  result.rounds.forEach(({score,possible},i)=>{
    const kind=score===possible?0:score>0?1:score===0?2:3
    counts[kind]++
    const left=Math.round(i*(952+gap)/n)
    const right=Math.round((i+1)*(952+gap)/n)-gap
    rect(64+left,1047,right-left,46,outcomes[kind][1])
  })
  const groups=result.mode==='mixed'?4:3
  outcomes.slice(0,groups).forEach(([label,color],i)=>{
    const x=groups===4?[64,278,571,812][i]:[64,403,803][i]
    rect(x,1138,24,24,color)
    text(label+' '+counts[i],x+38,1162,32,600,voidDark,i===1?244:160,'left',font)
  })

  // Footer
  rect(0,1210,w,140,voidDark)
  rect(0,1210,w,2,cyan)
  text('来挑战',64,1293,38,700,cyan,140,'left',font)
  text(result.url.replace(/^https:\/\//,'').replace(/\/$/,''),1016,1291,30,500,paper,755,'right',mono)
}
