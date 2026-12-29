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
const silver=['#56595e','#d9dcdb','#62646a','#494c51','#939596','#e0e0e0','#8e9192','#33353b','#56595e']
const X=263,Y=244,R=211
// Registration marks and the graduated rim stay still under the record.
const signal=getComputedStyle(document.documentElement).getPropertyValue('--signal').trim()
c.save()
c.translate(X,Y)
circle(0,0,228,'#edf7ff83',.85)
for(let i=0;i<180;i++){
  const major=i%15===0
  rect(-.65,-228,major?2:1,major?8:3,0,major?'#f6fcff':'#eff7ff9c')
  c.rotate(tau/180)
}
for(const [start,end,color] of [[-.23,.09,'#e4f1f7'],[.25,.43,signal],[.58,.88,'#e4f1f7'],[1.07,1.32,signal]]){
  c.beginPath();c.arc(0,0,228,start*pi,end*pi)
  c.lineWidth=2.5;c.strokeStyle=color;c.stroke()
}
c.restore()
shadow(10,14,.65)
circle(X,Y,217,'#0c0d0f')
shadow(0,0,0)
metal(X,Y,216,['#19191b','#83898e','#e5eff6','#414855','#242326','#969fa8','#131418','#19191b'])
circle(X,Y,213,'#030405')
c = context('disc')
c.translate(260,260)
circle(0,0,259,'#000')
for(let i=0;i<254;i++){
  const r=258-i*.72, value=Math.floor(17+rand()*19)
  circle(0,0,r,'rgb('+value+','+(value+1)+','+(value+4)+')',.78)
}
for(const r of [254,249,214,173,132,104,93]){
  circle(0,0,r,'#070708',r===93?12:3.6)
  circle(0,0,r+.65,'#ffffff20',.55)
}
circle(0,0,91,'#171719')
circle(0,0,87,'#08080a')
circle(0,0,85,'#17181a',2)
// Two-colour print. The graphic above the spindle echoes the site mark.
c.save()
circle(0,0,83,signal)
c.clip()
grain(-84,-84,168,168,.17,18000)
const ink='#171a1c'
c.fillStyle=ink
c.textAlign='center'
c.save()
c.translate(-30,-61);c.scale(1.25,1.25)
c.fill(new Path2D('M0 34 20 3h6L6 34zm10 0L30 3h6L16 34zm10 0 11-17 3 6-7 11z M33 15l4-6 11 25h-7zm-2 19 4-6 3 6z M0 37h48v2H0z'))
c.restore()
circle(0,0,77,ink,1.2)
c.font='900 italic 23px Arial'
c.fillText('SIREN',0,36)
c.font='bold 8px Arial';c.fillText('G U E S S E R',0,48)
c.font='bold 9px Arial';c.fillText('SIDE',-53,3);c.fillText('A',53,3)
for(let i=0;i<20;i++)rect(-22+i*2.25,55,i%3===0?1.9:1,9,0,ink)
c.restore()
circle(0,0,9,ink)
c=context('light')
// Soft, stationary reflections across the moving grooves
c.save()
circle(X,Y,R,grad(c.createConicGradient(-.5,X,Y),
 '#00000018','#bcc4da11','#e9edf737','#ffffff08','#11121c33','#05050980',
 '#14151545','#f8f5ee18','#ffffff36','#ccd0d912','#00000044','#00000055',
 '#00000014','#b5b8c050','#dcdfe85c','#ffffff12','#9695a500','#00000065',
 '#0000007a','#0d0e1135','#e6e6f01d','#fffefe50','#d3d4df22','#00000018','#00000018'))
c.globalCompositeOperation='destination-out'
circle(X,Y,68.8,'#000')
c.restore()
circle(X,Y,8.5,'#1b1313')
metal(X,Y,7.2,silver);circle(X-1,Y-1,3.8,radial(X-2,Y-2,5,'#fcfcfa','#afafad','#4d4b4a'))
// Tonearm bearings, brushed tube and cartridge
c=context('arm')
shadow(6,11,.65)
circle(519,80,42,'#0d0e10')
shadow(0,0,0)
metal(519,80,40,['#111217','#414247','#111316','#57595e','#111217'])
circle(519,80,36,'#151619')
metal(519,80,32,silver);circle(519,80,30,'#242529')
for(let i=0;i<48;i++){
  const a=tau*i/48;circle(519+28*Math.cos(a),80+28*Math.sin(a),.6,'#818186')
}
c.save()
c.translate(519,80);c.rotate(.09)
shadow(5,4,.6)
rect(-15,-54,30,45,4,line(-15,0,15,0,'#101012','#43444a','#585b5f','#2c2e31','#111215'))
shadow(0,0,0)
for(let i=-49;i<-15;i+=3.1)rect(-14,i,28,.9,0,'#101014aa')
rect(-10,-32,20,75,2,line(-10,0,10,0,...silver.slice(0,5)))
c.restore()
function tube(w,color){
  c.beginPath();c.moveTo(518,88);c.lineTo(503,251);c.quadraticCurveTo(501,268,487,281)
  c.lineTo(438,329);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
shadow(9,7,.8);tube(11,'#111215');shadow(0,0,0)
tube(9,'#55565a')
c.save();c.translate(-.9,-.6);tube(6.4,'#a2a2a5');c.translate(-1.1,-.8);tube(3,'#ebebeb');c.restore()
metal(519,80,21,silver)
circle(519,80,19.5,'#121315');metal(519,80,18,['#29292c','#505055','#252629','#101115','#39393d','#29292c'])
circle(519,80,12,'#26272a');circle(519,80,11.5,'#0e0e12',1)
c.save();c.translate(446,321);c.rotate(.8)
shadow(7,6,.74)
rect(-8,-22,16,32,3,line(-8,0,8,0,'#131416','#62636a','#131416'))
rect(-13,-6,26,56,4,'#090a0d')
shadow(0,0,0)
rect(-12,-7,24,51,3,line(-11,0,13,0,'#3b3c40','#252629','#151619'))
rect(-9,35,18,14,2,signal)
rect(-12,28,24,12,1,'#0c0d0e')
rect(10,6,20,4,2,'#101114');rect(10,6,20,1,1,'#878888')
for(let x of [-6,6]){metal(x,5,2.7,silver);rect(x-1.8,4.6,3.6,1,0,'#16181b')}
for(let i=0;i<4;i++)rect(-8,13+i*3.2,16,1,0,'#090a0c')
c.restore()
})()
