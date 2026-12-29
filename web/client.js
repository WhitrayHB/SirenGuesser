"use strict";
const $ = id => document.getElementById(id)
const paths = {
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01" stroke-width="2.3"/>',
  go:'<path fill="currentColor" stroke="none" d="M1 3h6l7 9-7 9H1l7-9zm9 0h6l7 9-7 9h-6l7-9z"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  filter:'<path d="M2 4h20l-8 9v6l-4 2v-8z"/>',
  upload:'<path d="M4 15v5h16v-5M12 15V3M7 8l5-5 5 5"/>',
  download:'<path d="M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5"/>',
  search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  film:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="m3 10 18 0M7 5l3 5m3-5 3 5"/>',
  stage:'<path d="M3 20h18M5 17l4-9h6l4 9M9 4h6M12 12v4"/>',
  album:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M6 12a6 6 0 0 1 6-6"/>',
  note:'<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 4.7Q6 2.6 8 3.7L20 11Q21.6 12 20 13L8 20.3Q6 21.4 6 19.3Z"/>',
  pause:'<path stroke-width="5" d="M8 5v14m8-14v14"/>',
  volume:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q2.5 3 0 6m3-9q5 6 0 12"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  trophy:'<path d="M7 3h10v6c0 4-2.2 6-5 6S7 13 7 9zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 3v5m-4 1h8"/>',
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
const library=staticQuiz.library
let state,settings={...defaultSettings(),...read('settings',{})}
let answers={}, busy=false, deadline=0, toastId, locked=false
const historyList=()=>read('history',[])
function notice(text) {
  $('toast').textContent=text
  $('toast').hidden=false
  clearTimeout(toastId)
  toastId=setTimeout(()=>$('toast').hidden=true,2900)
}
function advance(action,extra={}) {
  return staticQuiz.request(action,{game:state?.game,round:state?.round,stage:state?.stage,...extra})
}
function saveDraft() {
  store('draft',{round:state.round,answers,deadline},'sessionStorage')
}
function change(action,extra={}) {
  if(busy)return
  busy=true
  try{
    const next=advance(action,extra)
    if(!next){busy=false;showSetup();return}
    const fresh = next.round!==state?.round
    state=next
    store('activeV3',state.stage==='end'?null:state.game,'sessionStorage')
    if(fresh){
      const saved=read('draft',{},'sessionStorage')
      const resume=saved.round===state.round
      answers=resume?saved.answers:{}
      deadline=resume?saved.deadline:0
      if(state.started)deadline=!state.limit?-1:Math.min(deadline||Infinity,Date.now()+state.remaining*1000)
      locked=false
    }
    if(state.stage!=='guess'){deadline=0;locked=false;pause()}
    render()
    if(fresh&&state.stage!=='end')setupAudio()
    if(state.stage==='end'){++initKey;audio.onloadedmetadata=audio.onerror=null;audio.removeAttribute('src');audio.load()}
    if(action==='next'||action==='new'||action==='submit')window.scrollTo({top:0,behavior:'instant'})
    busy=false
    if(state.stage==='guess'&&deadline>0&&Date.now()>=deadline)finish(true)
  }catch(e){
    busy=false
    console.error(e)
    if(!state){showSetup();notice('请检查题库和游戏设置。')}
    else notice('无法继续本局，请在设置中开始新局。')
  }
}
function startTime(){
  if(!state||deadline||state.stage!=='guess'||locked)return
  const started=advance('start')
  deadline=state.limit?Date.now()+started.remaining*1000:-1
  saveDraft()
  $('submit').disabled=false
  $('submit').innerHTML='提交答案 '+icon('next')
  updateTime()
}
function updateTime(){
  if(!state||state.stage!=='guess'||locked)return
  const remaining=deadline>0?Math.max(0,Math.ceil((deadline-Date.now())/1000)):state.limit
  const time=state.limit?clock(remaining).padStart(5,'0'):'不限时'
  if(dialog.open&&$('timeLeft'))$('timeLeft').textContent=time
  const el=$('countdown')
  if(el && el.querySelector('b').textContent!==time){
    el.querySelector('b').textContent=time
    el.classList.toggle('urgent',!!state.limit&&remaining<=10)
  }
  if(state.limit&&remaining===0&&!busy)finish(true)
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
  if(deadline>0 && Date.now()>=deadline){finish(true);return false}
  return true
}

// The same random offset is reused for pause, replay and reload.
let offset=0, clip=15, prepared=false, wanted=false, ended=false
let playDeadline, drawFrame, initKey=0, envelope=[]
const waveColor=getComputedStyle(document.documentElement).getPropertyValue('--cyan').trim()||'#22BBFF'
function wave(progress=0){
  const canvas=$('wave'), ctx=canvas.getContext('2d')
  const w=canvas.width, h=canvas.height, step=w/envelope.length
  ctx.clearRect(0,0,w,h)
  envelope.forEach((height,i)=>{
    ctx.fillStyle=i/envelope.length<progress?waveColor:'#384354'
    ctx.fillRect(i*step,(h-height)/2,step*.56,height)
  })
  if(progress>0&&progress<1){
    ctx.fillStyle='#EEF1F5'
    ctx.fillRect(Math.min(w-3,Math.max(0,progress*w-1.5)),4,3,h-8)
  }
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
  const action=playing?'暂停播放':ended?'重新播放':'播放片段'
  const symbol=icon(playing?'pause':ended?'replay':'play')
  $('play').innerHTML=symbol
  $('play').setAttribute('aria-label',action)
  $('play').title=action+'（空格）'
  const discButton=document.querySelector('.discButton')
  discButton.innerHTML=symbol
  discButton.setAttribute('aria-label',action)
  discButton.classList.toggle('waiting',!wanted&&!deadline&&state?.stage==='guess')
}
function audioFail(){
  if(!state||state.stage==='end')return
  pause()
  prepared=false
  $('mediaError').hidden=false
  document.querySelector('.discButton').disabled=true
  $('mediaError').querySelector('[data-action=replace]').hidden=!state.canReplace||!!deadline||state.stage!=='guess'
  $('mediaError').querySelector('span').textContent=!state.canReplace||deadline||state.stage!=='guess'?'请检查网络后重试。':'可以重试，或免费换一首。'
  playerUI('加载失败')
}
function setupAudio(){
  pause()
  const key=++initKey
  ended=false;prepared=false;offset=0;clip=state.seconds
  $('mediaError').hidden=true
  document.querySelector('.discButton').disabled=false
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
  $('volumeBtn').setAttribute('aria-pressed',String(!n))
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
  $('score').insertAdjacentHTML('beforebegin','<div id="countdown">'+icon('time')+'<b>'+(state.stage==='guess'?'':'已交卷')+'</b></div>')
  updateTime()
}
function heading(name,extra=''){
  return '<div class="label"><h2>'+name+'</h2>'+extra+'</div>'
}
const choiceIcons=['ticket','mic','dice','home','film','stage','album','note']
function renderGuess(){
  const title=state.mode==='title'
  const opts=state.names.map((name,i)=>'<button class="answer" data-action="choose" data-index="'+i+'"><span class="letter">'+'ABCD'[i]+'</span><span>'+esc(name)+'</span><em>'+icon('check')+'</em></button>').join('')
  const cats=Object.keys(state.groups).map((cat,i)=>'<button class="category" data-action="category" data-index="'+i+'">'+icon(choiceIcons[i]||'note')+esc(cat)+icon('check')+'</button>').join('')
  quiz.innerHTML='<div class="questions">'+heading(state.mode==='fill'?'填充信息':'猜歌名','<span class="reward">'+(state.mode==='fill'?'每项 +10 分':'+10 分')+'</span>')+'<div id="names">'+opts+'</div>'+
    (title?'':'<div class="classification">'+heading('曲目分类','<span>可多选 · 额外答对 +5 分</span>')+'<div id="cats">'+cats+'</div><div id="more"></div></div>')+
    '</div><div class="actions"><button class="textButton" data-action="clear">清空选择</button><button id="submit" class="primary" data-action="submit" '+(!deadline?'disabled':'')+'>'+(deadline?'提交答案 '+icon('next'):'播放后可提交')+'</button></div>'
  paint()
}
function paint(){
  if(state.mode==='fill')$('names').innerHTML=fillControl('曲目名称')
  quiz.querySelectorAll('.answer').forEach((b,i)=>b.setAttribute('aria-pressed',answers['曲目名称']===state.names[i]))
  const selected=answers['曲目分类']||[]
  const cats=Object.keys(state.groups)
  quiz.querySelectorAll('.category').forEach((b,i)=>b.setAttribute('aria-pressed',selected.includes(cats[i])))
  quiz.querySelector('[data-action=clear]').disabled=!selected.length&&!answers['曲目名称']
  if($('more')){
    $('more').innerHTML=cats.filter(c=>selected.includes(c)).map(c=>{
      const fields=state.groups[c]
      if(state.mode==='fill')return '<div class="fillGroup"><h3>'+esc(c)+'</h3>'+fields.map(f=>'<div><span>'+esc(f.id)+'</span>'+fillControl(f.id)+'</div>').join('')+'</div>'
      return '<div class="detailRow">'+fields.map(f=>'<label><span>'+esc(f.id)+'</span><select data-id="'+esc(f.id)+'"><option value="">暂不作答</option>'+f.options.map(o=>'<option value="'+esc(o)+'" '+(o===answers[f.id]?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>').join('')+'</div>'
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
    const tone=f.points<0||(f.points===0&&value)?'bad':f.points===f.possible?'good':(f.points>0?'partial':'blank')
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
    feedback(r)+links(r)+'</div><div class="actions"><button class="primary" data-action="next">'+(state.number===state.length?'查看结算':'下一首')+icon('next')+'</button></div>'
}
function renderEnd(){
  const h=state.history,possible=h.reduce((sum,r)=>sum+r.possible,0)
  const record={id:state.game,date:Date.now(),mode:state.mode,total:state.total,length:state.length,possible}
  let history=historyList()
  if(!history.some(row=>row.id===state.game))store('history',[record,...history].slice(0,30))
  $('summary').innerHTML='<div class="endHead"><div><h1>对局结算<small aria-hidden="true">RESULT</small></h1><p>'+esc([library.modes[state.mode],state.bankLabel,'共 '+h.length+' 首'].filter(Boolean).join(' · '))+'</p></div><div><strong>'+state.total+'</strong> / '+possible+' 分</div></div>'+
    '<section id="scoreView" aria-label="本局表现"></section>'+
    '<section class="scoreShare" aria-label="战绩分享">'+
      '<details'+(compact.matches?'':' open')+'><summary>战绩图预览<small>不含曲名和答案</small>'+icon('next')+'</summary>'+
      '<div data-score-preview role="img" aria-label="本局战绩分享图"></div></details>'+
      '<div class="scoreButtons">'+
        '<button class="secondary" data-action="save-score" disabled>'+icon('download')+'<span data-score-label>保存 PNG</span></button>'+
        '<button class="secondary" data-action="share-score" disabled>'+icon('upload')+'<span data-score-label>分享战绩</span></button>'+
      '</div>'+
    '</section><div class="actions"><button data-action="settings">'+icon('settings')+'更改设置</button><button data-action="again" class="primary">再来一局 '+icon('reload')+'</button></div>'
}
// The export buttons and their pre-rendered image stay mounted when paging.
function renderScoreView(report,view){
  const detail=view.kind==='detail'
  $('summary').dataset.scoreView=view.kind
  const tabs='<div class="reviewTabs" role="group" aria-label="结算视图">'+
    '<button data-review="summary" aria-pressed="'+!detail+'">'+icon('trophy')+'摘要</button>'+
    '<button data-review="detail" aria-pressed="'+detail+'">'+icon('album')+'逐题复盘</button></div>'
  const context=detail
    ? '<label class="missedOnly"><input type="checkbox" data-review="missed"'+(view.onlyMissed?' checked':'')+(view.missed?'':' disabled')+'>只看失分题</label>'
    : '<span class="timeoutCount">'+icon('time')+'超时 '+view.timedOut+' 首</span>'
  $('scoreView').innerHTML='<div class="reviewTools">'+tabs+context+'</div>'+
    (detail?reviewSong(view):reviewTotals(report,view))
}
function reviewTotals(report,view){
  const totals=[['全对',view.perfect],['部分得分',view.partial],['零分',view.zero]]
  if(report.mode==='mixed')totals.push(['负分',view.negative])
  const fields=view.fields.length>4?view.groups:view.fields
  return '<dl class="songTotals" aria-label="各类得分的曲目数">'+totals.map(([label,n])=>
    '<div><dt>'+label+'</dt><dd>'+n+'<small> 首</small></dd></div>').join('')+'</dl>'+
    '<table class="scoreBreakdown"><thead><tr><th scope="col">计分项</th><th scope="col">全对 / 总项</th><th scope="col">未答</th><th scope="col">得分 / 满分</th></tr></thead><tbody>'+
    fields.filter(f=>f.count).map(f=>'<tr><th scope="row">'+esc(f.label)+'</th><td>'+f.correct+' / '+f.count+'</td><td>'+f.blank+'</td>'+
      '<td><strong'+(f.score<0?' class="bad"':'')+'>'+f.score+'</strong> / '+f.possible+'</td></tr>').join('')+
    '</tbody></table>'
}
function reviewSong(view){
  const r=view.current
  if(!r)return '<p class="noMissed" role="status">本局全部答对，没有失分题。</p>'
  const options=view.choices.map(q=>'<option value="'+q.number+'"'+(q.number===view.number?' selected':'')+'>第 '+q.number+' 首 · '+esc(q.name)+'</option>').join('')
  const rows=r.details.map(f=>{
    const mine=Array.isArray(f.value)?f.value.join('、'):f.value
    const correct=f.correct.join(Array.isArray(f.value)?'、':' / ')
    const tone=f.points===f.possible?'good':f.points>0?'partial':mine?'bad':'blank'
    return '<tr><th scope="row">'+esc(f.label)+'</th>'+
      '<td>'+(mine?esc(mine):'<span class="unanswered">未作答</span>')+'</td>'+
      '<td class="expected">'+esc(correct)+'</td>'+
      '<td class="'+tone+'"><strong>'+signed(f.points)+'</strong> / '+f.possible+'</td></tr>'
  }).join('')
  return '<div class="songPager">'+
    '<button class="secondary" aria-label="上一首" data-review="prev"'+(view.hasPrev?'':' disabled')+'>'+icon('back')+'<span>上一首</span></button>'+
    '<select data-review="jump" aria-label="选择复盘题目">'+options+'</select>'+
    '<button class="secondary" aria-label="下一首" data-review="next"'+(view.hasNext?'':' disabled')+'><span>下一首</span>'+icon('next')+'</button></div>'+
    '<div class="reviewMeta" role="status"><span>'+(view.onlyMissed?'失分题':'全部曲目')+' '+view.position+' / '+view.count+'</span>'+
    (r.timedOut?'<span class="bad">超时交卷</span>':'')+'<b>本题 '+signed(r.score)+' / '+r.possible+' 分</b></div>'+
    '<table class="reviewAnswers"><thead><tr><th scope="col">计分项</th><th scope="col">我的答案</th><th scope="col">正确答案</th><th scope="col">得分</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<div class="reviewSources"><span>'+esc(r.album)+'</span>'+links(r)+'</div>'
}
// Move the original controls into thumb reach. Playback and focus keep one source of truth.
const compact=matchMedia('(max-width: 760px)')
const transport=document.querySelector('.controls')
const playButton=$('play'),replayButton=transport.querySelector('.replay')
function placeTransport(){
  const actions=quiz.querySelector('.actions')
  if(compact.matches && actions){
    actions.prepend(playButton,replayButton)
  }else{
    transport.prepend(playButton)
    transport.querySelector('.timeline').after(replayButton)
  }
}
compact.addEventListener('change',placeTransport)
let disposeResults
function clearResults(){
  disposeResults?.()
  disposeResults=null
}
function render(){
  clearResults()
  $('loading').hidden=true
  $('board').classList.remove('preparing')
  $('setup').hidden=$('deckSummary').hidden=true
  $('quiz').hidden=$('toSetup').hidden=false
  const end=state.stage==='end'
  $('progress').hidden=$('board').hidden=$('hints').hidden=end
  $('summary').hidden=!end
  if(end){
    renderEnd()
    const result=scoreReport(state,library.modes)
    const review=bindScoreReview($('summary'),state.history,result,renderScoreView)
    const share=bindScoreShare($('summary'),result,drawScoreCard,notice)
    disposeResults=()=>{review();share()}
    return
  }
  renderProgress()
  if(state.stage==='guess')renderGuess()
  else renderResult()
  placeTransport()
  $('shortcut').hidden=state.stage!=='guess'||state.mode==='fill'
  $('pointHint').textContent=state.stage==='guess'?(state.mode==='mixed'?'答对 +10　答错 −5　留空 0':'答对 +10　答错或留空 0'):'可以重听本题片段'
}
function showModal(title,body) {
  dialog.innerHTML='<div class="modalHead"><h2 id="dialogTitle">'+title+'</h2><button aria-label="关闭" data-action="close">'+icon('close')+'</button></div>'+body
  if(!dialog.open)dialog.showModal()
}
function modal(action){
  if(action==='settings'){
    if(!state||state.stage==='end')return showSetup()
    showModal('结束本局？','<p>返回设置将放弃本局进度，未完成的对局不会计入战绩。</p><div class="actions"><button class="textButton" data-action="close">继续游戏</button><button class="primary" data-action="leave">返回设置</button></div>')
  }
  if(action==='rules')showModal('玩法说明',
    '<h3>从听到音乐开始计时</h3><p>开局自动播放第一题。点击唱片可暂停、继续，重听同一片段不会重置计时。限时模式到点自动交卷，也可以提前提交。</p>'+
    '<h3>猜歌名</h3><p>四选一，答对 +10 分，答错或留空 0 分。</p>'+
    '<h3>猜信息</h3><p>选择歌名、分类和出处，每项答对 +10 分，答错 −5 分，留空 0 分。歌名猜错仍能获得出处分。</p>'+
    '<h3>填充信息</h3><p>从完整信息库搜索歌名和各项出处，点击候选项或按回车填入。答对 +10 分，答错或留空 0 分。没有对应资料的栏位不计分。</p>'+
    '<h3>一首歌可以有多个分类</h3><p>首个正确分类 +10 分，之后每多选对一个 +5 分。只有猜信息模式每选错一个分类扣 5 分。选错分类时，下属问题不计分。多人 MV 或多结局只需答对一个。每题满分取决于可答项目。</p>'+
    '<h3>与朋友分享题库</h3><p>在开局页打开「筛选与导出」，勾选曲目。JSON 可导回游戏，CSV 是含曲目信息的清单。导入后点击应用即可切换题库。</p>')
  if(action==='history')showModal('本机战绩',historyList().map(r=>'<div class="history"><div>'+new Date(r.date).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'<small>'+esc(library.modes[r.mode])+' · '+r.length+' 首</small></div><strong>'+r.total+' / '+r.possible+'</strong></div>').join('')||'<p>还没有完成的对局。完成一局后，这里会保留最近 30 次成绩。</p>')
  if(action==='sources')showModal('来源与许可','<p>非官方单人猜歌游戏。音乐由塞壬唱片或 PRTS 公开试听提供，游戏内版本可能与正式发行版有差异。音乐及游戏相关权利归各自权利人所有。</p><p>题目依据 <a target="_blank" rel="noreferrer" href="https://prts.wiki/w/音乐鉴赏/游戏内音乐一览">PRTS 音乐鉴赏</a>、<a target="_blank" rel="noreferrer" href="https://prts.wiki/w/衍生作品/音乐">衍生作品</a>、各集成战略主题页和 <a target="_blank" href="https://github.com/Kengxxiao/ArknightsGameData" rel="noreferrer">ArknightsGameData</a> 整理。感谢各页贡献者。社区资料经提取与改编，按 <a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a> 共享。部分标注仍可能有误。</p><p>Barlow / Barlow Condensed / JetBrains Mono · <a href="/OFL.txt" target="_blank">OFL</a></p>')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]')
  if(!b||b.disabled)return
  const a=b.dataset.action
  if(a==='close')return dialog.close()
  if(['rules','history','settings','sources'].includes(a))return modal(a)
  if(a==='leave')return showSetup()
  if(!state)return
  if(a==='play'||a==='replay')return play(a==='replay')
  if(a==='mute')return volume(audio.volume?0:read('lastVolume',.55))
  if(a==='retry'){setupAudio();play();return}
  if(a==='replace'){
    const length=state.length
    change('replace')
    if(length!==state.length)notice('题库余量不足，本局调整为 '+state.length+' 首')
    return
  }
  if(a==='again')return launch()
  if(a==='next')return change('next')
  if(!canEdit())return
  if(a==='submit')return finish()
  if(a==='clear'){answers={};paint();return}
  if(!deadline&&!wanted)play()
  if(a==='search')return openPicker(b.dataset.field)
  if(a==='remove'){
    delete answers[b.dataset.field]
    paint()
    quiz.querySelector('[data-action=search][data-field="'+CSS.escape(b.dataset.field)+'"]')?.focus()
    return
  }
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
  if(e.key===' '&&state.stage!=='end'&&!e.target.closest('button,a,summary')){e.preventDefault();play()}
  if(e.key==='Enter'&&!e.target.closest('button,a,summary')){
    e.preventDefault()
    if(state.stage==='guess')finish()
    else if(state.stage==='result')change('next')
  }
  if(state.stage==='guess'&&/^[a-d]$/i.test(e.key))document.querySelectorAll('.answer')[e.key.toLowerCase().charCodeAt(0)-97]?.click()
})
initSetup()
const game=read('activeV3',null,'sessionStorage')
if(game)change('resume',{game})
else showSetup()
