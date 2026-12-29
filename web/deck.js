// The turntable is drawn locally. The light stays fixed while the record turns.
(() => {
const $ = id => document.getElementById(id)
const pi = Math.PI, tau = pi * 2
let seed = 23341
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
function context(id) {
  const c = $(id).getContext('2d')
  c.scale(2,2)
  return c
}
let c = context('surface')
function circle(x,y,r,color,stroke=0) {
  c.beginPath(); c.arc(x,y,r,0,tau)
  if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}
  else {c.fillStyle=color;c.fill()}
}
function rect(x,y,w,h,r,fill) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function grad(g,...cols) {
  cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v))
  return g
}
const line=(x,y,x1,y1,...colors)=>grad(c.createLinearGradient(x,y,x1,y1),...colors)
function radial(x,y,r,...colors) {return grad(c.createRadialGradient(x,y,0,x,y,r),...colors)}
function metal(x,y,r,colors) {
  circle(x,y,r,grad(c.createConicGradient(-.6,x,y),...colors))
}
function shadow(y,b,a) {
  c.shadowOffsetY=y*2;c.shadowBlur=b*2;c.shadowColor='rgba(0,0,0,'+a+')'
}
function grain(x,y,w,h,alpha,n) {
  c.save()
  for(let i=0;i<n;i++){
    c.fillStyle=rand()>.54?'white':'black'
    c.globalAlpha=rand()*alpha
    c.fillRect(x+rand()*w,y+rand()*h,.6,.6)
  }
  c.restore()
}
const styles=getComputedStyle(document.documentElement)
const cyan=styles.getPropertyValue('--cyan').trim()||'#22BBFF'
const amber=styles.getPropertyValue('--amber').trim()||'#F4C61B'
const silver=['#4e5662','#c9d4e0','#5a6370','#3e4550','#8d99a8','#dbe3ec','#808b99','#2b3038','#4e5662']
const X=263,Y=244,R=211
// Registration marks and the graduated azimuth rim stay still under the record.
c.save()
c.translate(X,Y)
circle(0,0,228,'rgba(180,198,216,0.48)',.85)
circle(0,0,234,'rgba(143,166,190,0.16)',.75)
for(let i=0;i<180;i++){
  const major=i%15===0
  rect(-.65,-228,major?2:1,major?9:3.2,0,major?'#eef4fa':'rgba(196,214,232,0.52)')
  c.rotate(tau/180)
}
// Cardinal crosshair fiducials at 0/90/180/270 deg
for(const a of [0,pi/2,pi,pi*1.5]){
  c.save();c.rotate(a)
  rect(-.75,-241,1.5,10,0,cyan)
  c.restore()
}
for(const [start,end,color] of [[-.23,.09,'#cddae6'],[.25,.43,cyan],[.58,.88,'#cddae6'],[1.07,1.32,cyan],[1.36,1.42,amber]]){
  c.beginPath();c.arc(0,0,228,start*pi,end*pi)
  c.lineWidth=2.5;c.strokeStyle=color;c.stroke()
}
c.restore()
shadow(10,14,.68)
circle(X,Y,217,'#090b0f')
shadow(0,0,0)
metal(X,Y,216,['#151920','#75808d','#dce7f2','#3a424f','#1c2026','#8c99a8','#101318','#151920'])
circle(X,Y,213,'#050709')
c = context('disc')
c.translate(260,260)
circle(0,0,259,'#040507')
for(let i=0;i<254;i++){
  const r=258-i*.72, value=Math.floor(15+rand()*18)
  circle(0,0,r,'rgb('+value+','+(value+2)+','+(value+6)+')',.78)
}
for(const r of [254,249,214,173,132,104,93]){
  circle(0,0,r,'#07090b',r===93?12:3.6)
  circle(0,0,r+.65,'rgba(210,228,245,0.14)',.55)
}
circle(0,0,91,'#14181f')
circle(0,0,87,'#080a0e')
circle(0,0,85,'#191e26',2)
// Monster Siren Records gold pressing label with sharp geometric prism mark.
c.save()
circle(0,0,83,amber)
c.clip()
grain(-84,-84,168,168,.14,14000)
const ink='#0e1217'
c.fillStyle=ink
c.textAlign='center'
c.save()
c.translate(-29,-62);c.scale(1.22,1.22)
c.fill(new Path2D('M2 33 19 4h6L8 33zm11 0L30 4h6L19 33zm11 0L34 15l9 18h-6.5l-2.5-6-3.5 6z M2 37h41v3H2z'))
c.restore()
circle(0,0,77,ink,1.3)
c.font='700 26px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'
c.fillText('SIREN',0,36)
c.font='700 8px "JetBrains Mono", "Barlow", Arial, sans-serif'
c.fillText('G U E S S E R',0,49)
c.font='700 9px "JetBrains Mono", monospace'
c.fillText('SIDE',-53,3);c.fillText('A',53,3)
for(let i=0;i<20;i++)rect(-22+i*2.25,56,i%3===0?1.9:1,8,0,ink)
c.restore()
circle(0,0,9,ink)
c=context('light')
// Soft, stationary reflections across the moving grooves
c.save()
circle(X,Y,R,grad(c.createConicGradient(-.5,X,Y),
 '#00000018','#b8c6dc12','#e8f0fa38','#ffffff08','#10131c33','#05060a80',
 '#14171a45','#f2f6fb18','#ffffff34','#c8d2de12','#00000044','#00000055',
 '#00000014','#aeb8c650','#d8e2ee5c','#ffffff12','#909aac00','#00000065',
 '#0000007a','#0d101635','#e2ebf51d','#fffefe4e','#cdd6e222','#00000018','#00000018'))
c.globalCompositeOperation='destination-out'
circle(X,Y,68.8,'#000')
c.restore()
circle(X,Y,8.5,'#14181e')
metal(X,Y,7.2,silver);circle(X-1,Y-1,3.8,radial(X-2,Y-2,5,'#fcfdfe','#adb6c2','#4a515c'))
// Tonearm bearings, brushed titanium tube and Rhodes Cyan cartridge tip
c=context('arm')
shadow(6,11,.68)
circle(519,80,42,'#0a0c10')
shadow(0,0,0)
metal(519,80,40,['#101318','#3c434d','#11141a','#525a66','#101318'])
circle(519,80,36,'#13171d')
metal(519,80,32,silver);circle(519,80,30,'#1f242c')
for(let i=0;i<48;i++){
  const a=tau*i/48;circle(519+28*Math.cos(a),80+28*Math.sin(a),.6,'#8692a2')
}
c.save()
c.translate(519,80);c.rotate(.09)
shadow(5,4,.62)
rect(-15,-54,30,45,3,line(-15,0,15,0,'#0e1116','#3e4550','#565f6c','#272c34','#0e1116'))
shadow(0,0,0)
for(let i=-49;i<-15;i+=3.1)rect(-14,i,28,.9,0,'#0d1015aa')
rect(-10,-32,20,75,2,line(-10,0,10,0,...silver.slice(0,5)))
c.restore()
function tube(w,color){
  c.beginPath();c.moveTo(518,88);c.lineTo(503,251);c.quadraticCurveTo(501,268,487,281)
  c.lineTo(438,329);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
shadow(9,7,.8);tube(11,'#0d1014');shadow(0,0,0)
tube(9,'#4e5662')
c.save();c.translate(-.9,-.6);tube(6.4,'#9aa6b4');c.translate(-1.1,-.8);tube(3,'#e6edf5');c.restore()
metal(519,80,21,silver)
circle(519,80,19.5,'#0f1318');metal(519,80,18,['#252a32','#4d5562','#20252c','#0e1116','#343b46','#252a32'])
circle(519,80,12,'#21262e');circle(519,80,11.5,'#0c0f14',1)
c.save();c.translate(446,321);c.rotate(.8)
shadow(7,6,.74)
rect(-8,-22,16,32,2,line(-8,0,8,0,'#111419','#5a6472','#111419'))
rect(-13,-6,26,56,3,'#080a0e')
shadow(0,0,0)
rect(-12,-7,24,51,2,line(-11,0,13,0,'#343b46','#20252e','#12161c'))
rect(-9,35,18,14,1,cyan)
rect(-12,28,24,12,1,'#0b0d11')
rect(10,6,20,4,1,'#0e1116');rect(10,6,20,1,1,'#8d9aa8')
for(let x of [-6,6]){metal(x,5,2.7,silver);rect(x-1.8,4.6,3.6,1,0,'#14181f')}
for(let i=0;i<4;i++)rect(-8,13+i*3.2,16,1,0,'#090b0f')
c.restore()
})()
