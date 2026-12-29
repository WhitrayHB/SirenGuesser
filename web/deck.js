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
// Plinth and recessed platter
rect(0,0,590,475,0,line(60,0,500,425,'#393b3e','#292b2e','#212225'))
grain(0,0,590,475,.066,165000)
for(const [x,y] of [[21,451],[563,451],[563,22]]){
  circle(x,y,4.6,'#ffffff20');circle(x,y-.5,4.4,'#131417')
  metal(x,y,3.4,['#242526','#44464a','#343438','#57585a','#242526'])
  c.save();c.translate(x,y);c.rotate(-.58);rect(-2.3,-.55,4.6,1,0,'#141419');c.restore()
}
shadow(7,14,.65)
circle(X,Y,220,'#0c0d0f')
shadow(0,0,0)
metal(X,Y,219,['#19191b','#08090b','#515257','#1c1d20','#242326','#595b60','#131418','#19191b'])
circle(X,Y,217,'#111215')
for(let i=0;i<380;i++){
  const t=i/380*tau
  circle(X+215*Math.sin(t),Y+215*Math.cos(t),.77,'#777a7e')
}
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
// Printed orange label
c.save()
circle(0,0,83,line(-60,-75,70,66,'#ff9060','#ff6e35','#f05c29'))
c.clip()
grain(-84,-84,168,168,.15,35000)
c.fillStyle='#211b1a'
c.textAlign='center'
c.font='bold 59px Arial'
c.fillText('?',0,-13)
for(let i=0;i<14;i++){
  c.beginPath()
  for(let x=-88;x<88;x++){
    const y=23+i*2.2+Math.sin(x*.065+i*.09)*6+Math.sin(x*.036-i*.09)*8
    c.lineTo(x,y)
  }
  c.strokeStyle='#251c1ce0';c.lineWidth=1.2;c.stroke()
}
for(let i=0;i<84;i++){
  c.save();c.rotate(i*tau/84)
  rect(-.5,-79,1,i%7===0?5:1.5,0,'#2c1b1a88');c.restore()
}
c.font='bold 8px Arial';c.fillText('S I R E N',0,66)
c.font='bold 7px Arial';c.fillText('SIDE',-54,2);c.fillText('A',55,2)
c.restore()
circle(0,0,81,'#29171399',.63)
circle(0,0,9,'#4f2418')
c=context('arm')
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
rect(-9,35,18,14,2,'#fa6a34')
rect(-12,28,24,12,1,'#0c0d0e')
rect(10,6,20,4,2,'#101114');rect(10,6,20,1,1,'#878888')
for(let x of [-6,6]){metal(x,5,2.7,silver);rect(x-1.8,4.6,3.6,1,0,'#16181b')}
for(let i=0;i<4;i++)rect(-8,13+i*3.2,16,1,0,'#090a0c')
c.restore()
// Plinth power lamp and selector
rect(498,398,53,22,6,'#121316');rect(500,400,49,18,4,'#303136')
rect(504,403,20,12,2,'#101114');rect(505,404,18,3,1,'#ff713b')
for(let i=0;i<4;i++)rect(531+i*3,405,1,8,.5,'#141518')
})()
