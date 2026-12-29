"use strict";
const $ = id => document.getElementById(id)
const paths = {
  play:'<path fill="currentColor" stroke="none" d="M6 4.7Q6 2.6 8 3.7L20 11Q21.6 12 20 13L8 20.3Q6 21.4 6 19.3Z"/>',
  pause:'<path stroke-width="5" d="M8 5v14m8-14v14"/>',
  volume:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q2.5 3 0 6m3-9q5 6 0 12"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  trophy:'<path d="M7 3h10v6c0 4-2.2 6-5 6S7 13 7 9zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 3v5m-4 1h8"/>',
  history:'<path d="M3 5v5h5M3.2 10a9 9 0 1 1 1 7M12 7v5l3 2"/>',
  replay:'<path d="M4 10a8 8 0 1 0 8-6H8m3-3L7 4l4 4"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4.1 2.2q-1.5 1-1.5 2.6M12 17h.01"/>',
  settings:'<path d="M4 6h3m4 0h9M4 12h9m4 0h3M4 18h5m4 0h7"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/>',
  time:'<circle cx="12" cy="13" r="8"/><path d="M10 2h4M12 9v4l3 1.6M18.5 6.5 20 5"/>',
  mic:'<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/>',
  ticket:'<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 5v2m0 4v2m0 4v2"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4" transform="rotate(12 12 12)"/><path d="M8.7 7h.01M12 12h.01M15.3 17h.01" stroke-width="3"/>',
  home:'<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  check:'<path d="m5 12 4 4L19 6"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',out:'<path d="M5 19 19 5M7 5h12v12"/>',
  reload:'<path d="M4 10a8 8 0 1 1 1.6 7M4 4v6h6"/>'
}
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon))
const esc = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const staticQuiz=window.SirenStatic
const prefix='sg.static.'
const store = (k,v,storage='localStorage') => {try{window[storage].setItem(prefix+k,JSON.stringify(v))}catch{}}
const read = (k,def=null,storage='localStorage') => {try{return JSON.parse(window[storage].getItem(prefix+k))??def}catch{return def}}
const signed = n => n>0?'+'+n:String(n)
const clock = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const audio=$('audio'), dialog=$('dialog'), quiz=$('quiz')
let state, settings=read('settings',{mode:'mixed',length:10,seconds:15}), counts={mixed:437,title:946}
let answers={}, busy=false, deadline=0, toastId, locked=false
const historyList=()=>read('history',[])
function notice(text) {
  $('toast').textContent=text
  $('toast').hidden=false
  clearTimeout(toastId)
  toastId=setTimeout(()=>$('toast').hidden=true,2900)
}
function advance(action,extra={}) {
  return staticQuiz.request(action,{game:state?.game,round:state?.round,stage:state?.stage,...extra},settings)
}
function saveDraft() {
  store('draft',{round:state.round,answers,deadline},'sessionStorage')
}
function change(action,extra={}) {
  if(busy)return
  busy=true
  try{
    const next=advance(action,extra)
    const fresh = next.round!==state?.round
    state=next
    store('game',state.game,'sessionStorage')
    if(fresh){
      const saved=read('draft',{},'sessionStorage')
      const resume=saved.round===state.round
      answers=resume?saved.answers:{}
      deadline=resume?saved.deadline:0
      if(state.started)deadline=Math.min(deadline||Infinity,Date.now()+state.remaining*1000)
      locked=false
    }
    if(state.stage!=='guess'){deadline=0;locked=false;pause()}
    render()
    if(fresh&&state.stage!=='end')setupAudio()
    if(state.stage==='end'){audio.removeAttribute('src');audio.load()}
    if(action==='next'||action==='new'||action==='submit')window.scrollTo({top:0,behavior:'instant'})
    busy=false
    if(state.stage==='guess'&&deadline&&Date.now()>=deadline)finish(true)
  }catch(e){
    busy=false
    console.error(e)
    if(!state)$('loading').innerHTML='题库加载失败。<button data-action="refresh">重新加载</button>'
    else notice('无法继续本局，请在设置中开始新局。')
  }
}
function startTime(){
  if(deadline || state.stage!=='guess'||locked)return
  deadline=Date.now()+60000
  saveDraft()
  advance('start')
  $('submit').disabled=false
  updateTime()
}
function updateTime(){
  if(!state||state.stage!=='guess'||locked)return
  const remaining=deadline?Math.max(0,Math.ceil((deadline-Date.now())/1000)):60
  const el=$('countdown')
  if(el){
    el.querySelector('b').textContent=clock(remaining).padStart(5,'0')
    el.classList.toggle('urgent',remaining<=10)
  }
  if(remaining===0&&!busy)finish(true)
}
setInterval(updateTime,160)
document.addEventListener('visibilitychange',updateTime)
function finish(timed=false) {
  if(!state||locked||busy||state.stage!=='guess'||!deadline)return
  locked=true
  if(dialog.open)dialog.close()
  pause()
  $('submit').disabled=true
  $('submit').textContent=timed?'时间到，正在交卷…':'正在交卷…'
  change('submit',{answers})
}
function canEdit() {
  if(!state||state.stage!=='guess'||busy||locked)return false
  if(deadline && Date.now()>=deadline){finish(true);return false}
  return true
}

// The same random offset is reused for pause, replay and reload.
let offset=0, clip=15, prepared=false, wanted=false, ended=false
let playDeadline, drawFrame, initKey=0, envelope=[]
function wave(progress=0){
  const canvas=$('wave'), ctx=canvas.getContext('2d')
  const w=canvas.width, h=canvas.height, step=w/envelope.length
  ctx.clearRect(0,0,w,h)
  envelope.forEach((height,i)=>{
    ctx.fillStyle=i/envelope.length<progress?'#ff7947':'#85888f'
    ctx.beginPath();ctx.roundRect(i*step,(h-height)/2,step*.53,height,step*.22);ctx.fill()
  })
}
function showProgress(t=0){
  const passed=Math.min(clip,Math.max(0,t))
  $('elapsed').textContent=clock(passed)
  $('duration').textContent=clock(clip)
  wave(passed/clip)
}
function playerUI(label,playing=false){
  $('status').textContent=label
  $('board').classList.toggle('playing',playing)
  $('play').innerHTML=icon(playing?'pause':ended?'replay':'play')
  $('play').setAttribute('aria-label',playing?'暂停播放':ended?'重新播放':'播放片段')
  $('play').title=$('play').getAttribute('aria-label')+'（空格）'
}
function audioFail(){
  if(!state||state.stage==='end')return
  pause()
  prepared=false
  $('mediaError').hidden=false
  $('mediaError').querySelector('[data-action=replace]').hidden=!!deadline||state.stage!=='guess'
  $('mediaError').querySelector('span').textContent=deadline||state.stage!=='guess'?'请检查网络后重试。':'可以重试，或免费换一首。'
  playerUI('加载失败')
}
function setupAudio(){
  pause()
  const key=++initKey
  ended=false;prepared=false;offset=0;clip=state.seconds
  $('mediaError').hidden=true
  envelope=Array.from({length:79},(_,i)=>9+(20+Math.random()*49)*(.68+.21*Math.sin(i*.21)+.17*Math.cos(i*.49)))
  showProgress()
  playerUI('点击播放')
  audio.onloadedmetadata=()=>{
    if(key!==initKey)return
    if(!Number.isFinite(audio.duration)||audio.duration<2)return audio.onerror()
    clip=Math.min(state.seconds,Math.floor(audio.duration))
    offset=(audio.duration-clip)*state.offset
    audio.currentTime=offset
    prepared=true
    showProgress()
    if(!wanted)playerUI(deadline?'已暂停':'点击播放')
  }
  const urls=[...staticQuiz.media()]
  audio.onerror=()=>{
    if(key!==initKey||state.stage==='end')return
    if(!urls.length)return audioFail()
    const resume=wanted
    pause()
    prepared=false
    audio.src=urls.shift()
    audio.load()
    if(resume)play()
  }
  audio.src=urls.shift()
  audio.load()
}
function pause(){
  clearTimeout(playDeadline);cancelAnimationFrame(drawFrame)
  audio.pause();wanted=false
  playerUI(ended?'片段结束':prepared&&audio.currentTime>offset+.02?'已暂停':'点击播放')
}
function stopClip(){
  ended=true
  pause();showProgress(clip)
}
function drawPlaying(){
  if(!wanted||!prepared||audio.paused)return
  if(audio.currentTime>=offset+clip-.015)return stopClip()
  showProgress(audio.currentTime-offset)
  drawFrame=requestAnimationFrame(drawPlaying)
}
audio.onplaying=()=>{
  if(!wanted||!prepared||audio.seeking)return
  clearTimeout(playDeadline)
  startTime()
  playerUI('正在播放',true)
  cancelAnimationFrame(drawFrame);drawPlaying()
}
audio.onseeked=()=>{if(wanted&&!audio.paused&&audio.readyState>=3)audio.onplaying()}
audio.onwaiting=()=>{if(wanted)playerUI('缓冲中…')}
audio.ontimeupdate=()=>{if(prepared&&wanted&&audio.currentTime>=offset+clip)stopClip()}
audio.onended=()=>{if(wanted)stopClip()}
function play(restart=false){
  if(!state||state.stage==='end'||locked)return
  if(wanted&&!restart)return pause()
  if(!$('mediaError').hidden)setupAudio()
  if(prepared&&(restart||ended||audio.currentTime<offset)){
    audio.currentTime=offset;showProgress()
  }
  ended=false;wanted=true
  playerUI('缓冲中…')
  clearTimeout(playDeadline)
  const key=initKey
  playDeadline=setTimeout(()=>{if(key===initKey&&wanted)audio.onerror()},14000)
  audio.play().catch(e=>{
    if(key!==initKey||!wanted||e.name==='AbortError'||e.name==='NotSupportedError')return
    if(e.name==='NotAllowedError'){pause();notice('请再点一次播放');return}
    audioFail()
  })
}
function volume(n) {
  audio.volume=n
  $('volume').value=n
  $('volumeBtn').innerHTML=icon(n?'volume':'mute')
  if(n)store('lastVolume',n)
  store('volume',n)
}
volume(read('volume',.55))
$('volume').oninput=e=>volume(Number(e.target.value))

function renderProgress(){
  $('counter').innerHTML='<b>第 '+state.number+' 题</b><span>/ '+state.length+'</span>'
  $('steps').innerHTML=Array.from({length:state.length},(_,i)=>'<span class="'+(i<state.scores.length?'done':i===state.number-1?'current':'')+'"></span>').join('')
  $('score').querySelector('strong').textContent=state.total
  $('countdown')?.remove()
  $('score').insertAdjacentHTML('beforebegin','<div id="countdown">'+icon('time')+'<b>'+(state.stage==='guess'?'01:00':'已交卷')+'</b></div>')
  updateTime()
}
function heading(name,extra=''){
  return '<div class="label"><h2>'+name+'</h2>'+extra+'</div>'
}
const choiceIcons=['ticket','mic','dice','home']
function renderGuess(){
  const title=state.mode==='title'
  const opts=state.names.map((name,i)=>'<button class="answer" data-action="choose" data-index="'+i+'"><span class="letter">'+'ABCD'[i]+'</span><span>'+esc(name)+'</span><em>'+icon('check')+'</em></button>').join('')
  const cats=Object.keys(state.groups).map((cat,i)=>'<button class="category" data-action="category" data-index="'+i+'">'+icon(choiceIcons[i])+cat+'</button>').join('')
  quiz.innerHTML='<div class="questions">'+heading('猜歌名','<span class="reward">+10 分</span>')+'<div id="names">'+opts+'</div>'+
    (title?'':'<div class="classification">'+heading('曲目分类','<span>可多选 · 额外答对 +5 分</span>')+'<div id="cats">'+cats+'</div><div id="more"></div></div>')+
    '</div><div class="actions"><button class="textButton" data-action="clear">清空选择</button><button id="submit" class="primary ts-button" data-action="submit" '+(!deadline?'disabled':'')+'>提交答案 '+icon('next')+'</button></div>'
  paint()
}
function paint(){
  quiz.querySelectorAll('.answer').forEach((b,i)=>b.setAttribute('aria-pressed',answers['曲目名称']===state.names[i]))
  const selected=answers['曲目分类']||[]
  const cats=Object.keys(state.groups)
  quiz.querySelectorAll('.category').forEach((b,i)=>b.setAttribute('aria-pressed',selected.includes(cats[i])))
  quiz.querySelector('[data-action=clear]').disabled=!selected.length&&!answers['曲目名称']
  if($('more')){
    $('more').innerHTML=cats.filter(c=>selected.includes(c)).map(c=>{
      const fields=state.groups[c]
      return '<div class="detailRow">'+fields.map(f=>'<label><span>'+esc(f.id)+'</span><select data-id="'+esc(f.id)+'"><option value="">暂不作答</option>'+f.options.map(o=>'<option '+(o===answers[f.id]?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>').join('')+'</div>'
    }).join('')
  }
  saveDraft()
}
quiz.onchange=e=>{
  if(e.target.tagName!=='SELECT'||!canEdit())return
  answers[e.target.dataset.id]=e.target.value;saveDraft()
}
function feedback(r){
  return '<div class="feedback">'+r.details.map(f=>{
    const value=(Array.isArray(f.value)?f.value.join('、'):f.value)||''
    const tone=f.points<0?'bad':f.points===f.possible?'good':(f.points>0?'partial':'blank')
    return '<div class="mark '+tone+'"><div><span>'+esc(f.label)+'</span><b>'+esc(f.correct.join(' / '))+'</b>'+
      (tone==='good'?'':'<small>'+(value?'你的选择　'+esc(value):'未作答')+'</small>')+'</div><strong>'+signed(f.points)+'</strong></div>'
  }).join('')+'</div>'
}
function links(r) {
  return '<div class="sources"><a target="_blank" rel="noreferrer" href="'+esc(r.url)+'">塞壬唱片 '+icon('out')+'</a>'+(r.wiki?'<a target="_blank" rel="noreferrer" href="'+esc(r.wiki)+'">PRTS '+icon('out')+'</a>':'')+'</div>'
}
function renderResult(){
  const r=state.result
  quiz.innerHTML='<div class="results">'+heading(r.timedOut?'时间到，已交卷':'本题得分','<strong class="delta '+(r.score<0?'bad':'')+'">'+signed(r.score)+'<small> / '+r.possible+'</small></strong>')+
    feedback(r)+'</div><div class="actions">'+links(r)+'<button class="primary ts-button" data-action="next">'+(state.number===state.length?'查看结算':'下一首')+icon('next')+'</button></div>'
}
function renderEnd(){
  const h=state.history,possible=h.reduce((sum,r)=>sum+r.possible,0)
  const record={id:state.game,date:Date.now(),mode:state.mode,total:state.total,length:state.length,possible}
  let history=historyList()
  if(!history.some(row=>row.id===state.game))store('history',[record,...history].slice(0,30))
  $('summary').innerHTML='<div class="endHead"><div><h1>本局结束</h1><p>共 '+state.length+' 首，完整答对 '+h.filter(r=>r.score===r.possible).length+' 首</p></div><div><strong>'+state.total+'</strong> / '+possible+' 分</div></div><div class="recap">'+
    h.map((r,i)=>'<details><summary><span>'+(i+1)+'</span><b>'+esc(r.name)+'</b><strong class="'+(r.score<0?'bad':'')+'">'+signed(r.score)+' 分</strong>'+icon('next')+'</summary>'+feedback(r)+links(r)+'</details>').join('')+
    '</div><div class="actions"><button data-action="settings">更改设置</button><button data-action="again" class="primary">再来一局 '+icon('reload')+'</button></div>'
}
function render(){
  $('loading').hidden=true
  const end=state.stage==='end'
  $('progress').hidden=$('board').hidden=$('hints').hidden=end
  $('summary').hidden=!end
  if(end){renderEnd();return}
  renderProgress()
  if(state.stage==='guess')renderGuess()
  else renderResult()
  $('shortcut').hidden=state.stage!=='guess'
  $('pointHint').textContent=state.stage==='guess'?'答对 +10　答错 −5　留空 0':'可以重听本题片段'
}
function showModal(title,body) {
  dialog.innerHTML='<div class="modalHead"><h2 id="dialogTitle">'+title+'</h2><button aria-label="关闭" data-action="close">'+icon('close')+'</button></div>'+body
  if(!dialog.open)dialog.showModal()
}
function settingsModal(){
  const select=(label,name,options)=>'<fieldset><legend>'+label+'</legend><div>'+options.map(([v,t])=>'<label><input type="radio" name="'+name+'" value="'+v+'" '+(settings[name]===v?'checked':'')+'><span>'+t+'</span></label>').join('')+'</div></fieldset>'
  showModal('游戏设置','<form id="prefs">'+select('题库','mode',[['mixed','综合 · '+counts.mixed+' 首'],['title','只猜歌名 · '+counts.title+' 首']])+select('每局曲目','length',[5,10,20].map(n=>[n,n+' 首']))+select('片段长度','seconds',[10,15,30].map(n=>[n,n+' 秒']))+
    '<p>'+(staticQuiz.endpoint?'优先使用塞壬唱片，加载失败时自动尝试 PRTS 试听。':'当前使用 PRTS 试听库，部分独立 EP 暂无音源。')+'</p>'+
    '<p>每首限时 60 秒。开始新局将结束当前对局。</p><button type="submit" class="primary">开始新局</button></form>')
  $('prefs').onsubmit=e=>{
    e.preventDefault()
    const data=new FormData(e.target)
    settings={mode:data.get('mode'),length:+data.get('length'),seconds:+data.get('seconds')}
    store('settings',settings);dialog.close();change('new',settings)
  }
}
function modal(action){
  if(action==='settings')return settingsModal()
  if(action==='rules')showModal('玩法说明',
    '<h3>听一段，猜一首</h3><p>点击唱片或播放键，第一次发声后开始 60 秒倒计时。可以暂停、反复听同一片段，计时继续。到时自动交卷。</p>'+
    '<h3>歌名和出处分别计分</h3><p>选择歌名，勾选你认为合适的分类，再填下方出现的出处。重复点击可取消，交卷前可以随时修改。答对每项 +10 分，答错 −5 分，留空 0 分。</p>'+
    '<h3>一首歌可能有多个分类</h3><p>首个正确分类 +10 分，每多选对一个 +5 分，每选错一个 −5 分。选错分类时，下属问题不计分。歌名猜错仍可获得出处分。多人 MV 或多结局只需答对一个。</p><p>每首的满分由实际可答的项目决定，本局分数可以为负。全曲库模式仅猜歌名。</p>')
  if(action==='history')showModal('本机战绩',historyList().map(r=>'<div class="history"><div>'+new Date(r.date).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'<small>'+(r.mode==='mixed'?'综合':'只猜歌名')+' · '+r.length+' 首</small></div><strong>'+r.total+' / '+r.possible+'</strong></div>').join('')||'<p>还没有完成的对局。完成一局后，这里会保留最近 30 次成绩。</p>')
  if(action==='sources')showModal('来源与许可','<p>非官方单人猜歌游戏。音乐由塞壬唱片或 PRTS 公开试听提供，游戏内版本可能与正式发行版有差异。音乐及游戏相关权利归各自权利人所有。</p><p>题目依据 <a target="_blank" rel="noreferrer" href="https://prts.wiki/w/音乐鉴赏/游戏内音乐一览">PRTS 音乐鉴赏</a>、<a target="_blank" rel="noreferrer" href="https://prts.wiki/w/衍生作品/音乐">衍生作品</a>、各集成战略主题页和 <a target="_blank" href="https://github.com/Kengxxiao/ArknightsGameData" rel="noreferrer">ArknightsGameData</a> 整理。感谢各页贡献者。社区资料经提取与改编，按 <a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a> 共享。部分标注仍可能有误。</p><p>Instrument Sans · <a href="/OFL.txt" target="_blank">OFL</a></p>')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]')
  if(!b||b.disabled)return
  const a=b.dataset.action
  if(a==='close')return dialog.close()
  if(a==='refresh')return location.reload()
  if(['rules','history','settings','sources'].includes(a))return modal(a)
  if(!state)return
  if(a==='play'||a==='replay')return play(a==='replay')
  if(a==='mute')return volume(audio.volume?0:read('lastVolume',.55))
  if(a==='retry'){setupAudio();play();return}
  if(a==='replace')return change('replace')
  if(a==='again')return change('new',settings)
  if(a==='next')return change('next')
  if(!canEdit())return
  if(a==='submit')return finish()
  if(a==='clear'){answers={};paint();return}
  if(!deadline&&!wanted)play()
  if(a==='choose'){
    const name=state.names[b.dataset.index]
    answers['曲目名称']=answers['曲目名称']===name?'':name
  }
  if(a==='category'){
    const cat=Object.keys(state.groups)[b.dataset.index]
    const set=new Set(answers['曲目分类'])
    if(set.has(cat)){
      set.delete(cat)
      for(const f of state.groups[cat])delete answers[f.id]
    } else set.add(cat)
    answers['曲目分类']=[...set]
  }
  paint()
})
dialog.addEventListener('click',e=>{
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
})
document.addEventListener('keydown',e=>{
  if(!state||dialog.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select,textarea'))return
  if(e.key===' '&&state.stage!=='end'){e.preventDefault();play()}
  if(e.key==='Enter'&&!e.target.closest('button,a,summary')){
    e.preventDefault()
    if(state.stage==='guess')finish()
    else if(state.stage==='result')change('next')
  }
  if(state.stage==='guess'&&/^[a-d]$/i.test(e.key))document.querySelectorAll('.answer')[e.key.toLowerCase().charCodeAt(0)-97]?.click()
})
counts=staticQuiz.counts()
const game=read('game',null,'sessionStorage')
change(game?'resume':'new',game?{game}:settings)
