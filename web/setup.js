"use strict"

function defaultSettings(){
  return {mode:'fill',length:10,seconds:15,limit:60,fromStart:false,bank:{preset:'event'}}
}

function presetOptions(mode,spec,editing=false){
  const quick=['all','event','ep','rogue']
  const chosen=editing ? (spec.include?'import':spec.preset||'all') : library.describe(spec)
  const custom=editing ? chosen==='import' : !library.presets.some(([,label])=>label===chosen)
  let html=custom?'<option selected value="custom">'+(editing?'导入题库':chosen)+'</option>':''
  for(const [key,name] of library.presets){
    const selected=chosen===(editing?key:name)
    // Keep an advanced preset visible only while it is the active deck.
    if(!editing&&!selected&&!quick.includes(key))continue
    const n=library.filter(mode,{preset:key}).length
    if(!n&&!selected)continue
    html+='<option value="'+key+'" '+(selected?'selected':'')+'>'+name+(editing?'　'+n+' 首':'')+'</option>'
  }
  return html
}

function updateSetup(){
  const {mode,length,seconds,limit,fromStart,bank}=settings
  const list=library.filter(mode,bank), size=Math.min(length,library.capacity(list))
  const desc={
    title:'四选一猜歌名。答对 +10，答错或留空 0。',
    mixed:'选歌名、分类和出处。答对 +10，答错 −5，留空 0。',
    fill:'搜索并选填信息。答对 +10，答错或留空 0。'
  }
  $('modeHelp').textContent=desc[mode]
  $('bankCount').textContent=list.length+' 首可选'
  $('bankName').textContent=library.describe(bank)
  $('drawCount').textContent='本局 '+size+' 首'
  $('clipSummary').textContent=(fromStart?'开头':'随机')+' '+seconds+' 秒 · '+(limit?'每题 '+limit+' 秒':'不限时')
  $('capacityHelp').hidden=size===length
  $('capacityHelp').textContent=size?'去重后可抽 '+size+' 首，已自动缩短本局。':'此模式下没有可用曲目，请切换题库或调整筛选。'
  $('startGame').disabled=!size
  store('settings',settings)
}

function syncSetup(){
  for(const el of document.querySelectorAll('#modes input'))el.checked=settings.mode===el.value
  for(const k of ['length','seconds','limit'])$(k).value=settings[k]
  $('fromStart').checked=settings.fromStart
  $('preset').innerHTML=presetOptions(settings.mode,settings.bank)
  updateSetup()
}

function showSetup(){
  clearResults()
  const returning=!!state
  if(dialog.open)dialog.close()
  if(returning){
    ++initKey
    pause()
    audio.onloadedmetadata=audio.onerror=null
    audio.removeAttribute('src')
    audio.load()
  }
  state=null
  deadline=0
  answers={}
  locked=false
  store('activeV3',null,'sessionStorage')
  store('draft',null,'sessionStorage')
  $('mediaError').hidden=$('loading').hidden=$('progress').hidden=$('hints').hidden=true
  $('quiz').hidden=$('summary').hidden=$('bankEditor').hidden=$('toSetup').hidden=true
  $('board').hidden=$('setup').hidden=$('deckSummary').hidden=false
  $('board').classList.add('preparing')
  syncSetup()
  if(returning){
    window.scrollTo(0,0)
    $('setupTitle').focus({preventScroll:true})
  }
}

function launch(){
  $('toast').hidden=true
  change('new',settings)
  if(state?.stage==='guess')play()
}

function initSetup(){
  const choices={length:[1,3,5,10,15,20,30,50],seconds:[3,5,10,15,20,30,45,60],limit:[10,15,20,30,45,60,90,120,180,300,0]}
  const defaults=defaultSettings()
  if(!Object.hasOwn(library.modes,settings.mode))settings=defaults
  // The previous setup saved its defaults even when no controls were touched.
  if(settings.mode==='mixed'&&!Object.keys(settings.bank).length){
    settings.mode=defaults.mode
    settings.bank=defaults.bank
  }
  for(const [key,values] of Object.entries(choices)){
    const select=$(key)
    select.innerHTML=values.map(n=>'<option value="'+n+'">'+(n?n+(key==='length'?' 首':' 秒'):'不限时')+'</option>').join('')
    if(!values.includes(settings[key]))settings[key]=defaults[key]
    select.onchange=()=>{settings[key]=Number(select.value);updateSetup()}
  }
  $('fromStart').onchange=e=>{settings.fromStart=e.target.checked;updateSetup()}
  $('modes').onchange=e=>{
    settings.mode=e.target.value
    syncSetup()
  }
  $('preset').onchange=e=>{
    if(e.target.value==='custom')return
    settings.bank={preset:e.target.value}
    syncSetup()
  }
  $('resetSetup').onclick=()=>{settings=defaultSettings();syncSetup();notice('已恢复默认设置')}
  $('startGame').onclick=launch
  $('editBank').onclick=()=>editBank()
  // Keep both ends of a long song list reachable from the bottom bar.
  const jump=$('jumpBank')
  const listObserver=new IntersectionObserver(([entry])=>{
    jump.textContent=entry.isIntersecting?'改筛选':'看曲目'
    jump.setAttribute('aria-controls',entry.isIntersecting?'bankTitle':'preview')
  },{rootMargin:'0px 0px -115px'})
  listObserver.observe($('preview'))
  jump.onclick=()=>{
    const target=$(jump.getAttribute('aria-controls'))
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'start'})
  }
}

function downloadBank(mode,list,format){
  const json=format==='json'
  const file=new Blob([json?library.pack(mode,list):library.csv(list)],{
    type:json?'application/json;charset=utf-8':'text/csv;charset=utf-8'
  })
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='SirenGuesser-'+mode+'-'+list.length+'.'+format
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

// The editor owns its draft. Import, reset and exclusion never touch a live game.
function editBank(){
  let mode=settings.mode, spec={...settings.bank}, page=0, matches=[], selected=[]
  const editor=$('bankEditor'), pageSize=12
  const sortNames=new Intl.Collator('zh-CN',{numeric:true}).compare
  $('board').hidden=true
  editor.hidden=false
  $('fileInfo').hidden=true
  window.scrollTo(0,0)
  $('bankTitle').focus({preventScroll:true})
  function close(apply){
    if(apply){
      settings={...settings,mode,bank:spec}
      syncSetup()
    }
    editor.hidden=true
    $('board').hidden=false
    window.scrollTo(0,0)
    $('editBank').focus({preventScroll:true})
  }
  function setInfo(text,error=false){
    $('fileInfo').hidden=!text
    $('fileInfo').classList.toggle('bad',error)
    $('fileInfo').textContent=text
  }
  function refreshCount(){
    const excluded=new Set(spec.exclude)
    selected=matches.filter(id=>!excluded.has(id))
    const n=selected.length
    $('draftName').textContent=library.modes[mode]+' · JSON 可导回游戏，CSV 为曲目清单'
    $('matchCount').textContent='匹配 '+matches.length+' 首，已选 '+n+' 首'
    $('applyBank').textContent='应用 '+n+' 首'
    $('applyBank').disabled=$('exportPack').disabled=$('exportList').disabled=!n
    $('selectAll').disabled=!matches.length
    $('selectAll').textContent=n===matches.length&&n?'取消全选':'全选匹配项'
  }
  function drawPage(){
    const excluded=new Set(spec.exclude)
    $('songList').innerHTML=matches.slice(page*pageSize,(page+1)*pageSize).map(id=>{
      const s=library.songs[id], item=library.catalog[id]
      const subtitle=[s.album,...item.cats,...item.facets.movements,...item.facets.cast].filter(Boolean).join(' · ')
      return '<label class="track"><input type="checkbox" value="'+id+'" '+(excluded.has(id)?'':'checked')+'>'+
        '<span><b>'+esc(s.name)+'</b><small>'+esc(subtitle)+'</small></span><small>'+id+'</small></label>'
    }).join('')||'<div class="empty">没有匹配的曲目。<br>请减少筛选条件或换一个预设题库。</div>'
    $('pageNumber').textContent=(page+1)+' / '+Math.ceil(matches.length/pageSize)
    $('pageNumber').parentElement.hidden=!matches.length
    $('prevPage').disabled=!page
    $('nextPage').disabled=(page+1)*pageSize>=matches.length
    refreshCount()
  }
  function filter(){
    matches=library.matches(mode,spec).sort((a,b)=>sortNames(library.songs[a].name,library.songs[b].name))
    page=0
    $('moreFilters').querySelector('summary').textContent='更多条件'+
      (Object.keys(library.labels).filter(k=>spec[k]).length?' · 已筛选':'')
    drawPage()
  }
  function facetOptions(key){
    const values=key==='events'?library.eventsForMovement(spec.movements):library.facets[key]
    return '<option value="">不限</option>'+values.map(v=>
      '<option value="'+esc(v)+'" '+(v===spec[key]?'selected':'')+'>'+esc(v)+'</option>').join('')
  }
  function resetControls(){
    $('basePreset').innerHTML=presetOptions(mode,spec,true)
    $('bankQuery').value=spec.query||''
    $('catFilters').innerHTML=library.categories.map(c=>'<label><input type="checkbox" value="'+esc(c)+'" '+
      (spec.categories?.includes(c)?'checked':'')+'><span>'+icon('check')+esc(c)+'</span></label>').join('')
    $('facetFilters').innerHTML=Object.entries(library.labels).map(([k,label])=>
      '<label>'+esc(label)+'<select data-key="'+k+'">'+facetOptions(k)+'</select></label>').join('')
    $('moreFilters').open=Object.keys(library.labels).some(k=>spec[k])
    filter()
  }
  $('cancelBank').onclick=()=>close(false)
  editor.onkeydown=e=>{
    if(e.key==='Escape'&&!e.isComposing&&!dialog.open&&!e.target.matches('select,input[type=search]'))close(false)
  }
  $('applyBank').onclick=()=>close(true)
  $('basePreset').onchange=e=>{
    spec={preset:e.target.value}
    setInfo('')
    resetControls()
  }
  $('resetBank').onclick=()=>{spec={preset:'all'};mode=settings.mode;setInfo('');resetControls()}
  $('clearFilters').onclick=()=>{
    spec=spec.include?{include:spec.include,exclude:spec.exclude}:{preset:spec.preset,exclude:spec.exclude}
    resetControls()
  }
  $('bankQuery').oninput=e=>{spec.query=e.target.value;filter()}
  $('catFilters').onchange=()=>{
    spec.categories=Array.from($('catFilters').querySelectorAll(':checked'),el=>el.value)
    filter()
  }
  $('facetFilters').onchange=e=>{
    const key=e.target.dataset.key
    spec[key]=e.target.value
    if(key==='movements'){
      if(!library.eventsForMovement(spec.movements).includes(spec.events))delete spec.events
      $('facetFilters').querySelector('[data-key="events"]').innerHTML=facetOptions('events')
    }
    filter()
  }
  $('songList').onchange=e=>{
    const excluded=new Set(spec.exclude)
    if(e.target.checked)excluded.delete(e.target.value)
    else excluded.add(e.target.value)
    spec.exclude=[...excluded]
    refreshCount()
  }
  $('selectAll').onclick=()=>{
    const excluded=new Set(spec.exclude)
    for(const id of matches){
      if(selected.length===matches.length)excluded.add(id)
      else excluded.delete(id)
    }
    spec.exclude=[...excluded]
    drawPage()
  }
  function go(step){
    page+=step
    drawPage()
    $('preview').scrollIntoView({block:'start'})
    $('songList').querySelector('input').focus({preventScroll:true})
  }
  $('nextPage').onclick=()=>go(1)
  $('prevPage').onclick=()=>go(-1)
  $('exportPack').onclick=()=>downloadBank(mode,selected,'json')
  $('exportList').onclick=()=>downloadBank(mode,selected,'csv')
  $('importBank').onclick=()=>$('packFile').click()
  $('packFile').onchange=async function onImport(e){
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      if(file.size>262144)throw Error('文件过大，请选择 256 KB 以内的 JSON 题库。')
      const pack=library.unpack(await file.text())
      if(editor.hidden||e.target.onchange!==onImport)return
      mode=pack.mode
      spec=pack.spec
      resetControls()
      setInfo('已读入「'+library.modes[mode]+'」题库。'+(pack.skipped?'已跳过 '+pack.skipped+' 条重复或不可用记录。':'')+'点击应用后生效。')
    }catch(error){if(!editor.hidden&&e.target.onchange===onImport)setInfo(error.message,true)}
  }
  resetControls()
}

// Search always uses the full field dictionary, independent of the chosen deck.
function fillControl(label){
  const value=answers[label]
  return '<div class="fillField"><button data-action="search" data-field="'+esc(label)+'" aria-haspopup="dialog" aria-label="'+
    esc(label)+'，'+esc(value||'搜索并选填')+'">'+icon('search')+'<span>'+esc(value||'搜索'+label)+'</span></button>'+
    (value?'<button data-action="remove" data-field="'+esc(label)+'" aria-label="清除'+esc(label)+'">'+icon('close')+'</button>':'')+'</div>'
}
function openPicker(field){
  const placeholder=library.eventFields.includes(field)?'搜索活动、乐章或别称':'搜索'+field
  let items=[],cursor=0
  showModal('选填'+esc(field),'<div class="findLine"><input type="search" id="find" autocomplete="off" role="combobox" aria-controls="suggestions" aria-autocomplete="list" aria-expanded="true" aria-label="搜索'+esc(field)+'" placeholder="'+esc(placeholder)+'"><span id="timeLeft"></span></div>'+
    '<div id="found" role="status"></div><div id="suggestions" role="listbox" aria-label="'+esc(field)+'候选项"></div>')
  const input=$('find'), results=$('suggestions')
  // Some mobile keyboards resize only the visual viewport, leaving the dialog behind them.
  const viewport=window.visualViewport
  if(viewport){
    const fitPicker=()=>{
      const bottom=Math.max(0,window.innerHeight-viewport.offsetTop-viewport.height)
      dialog.style.setProperty('--keyboard-offset',bottom+'px')
      dialog.style.setProperty('--visible-height',viewport.height+'px')
    }
    fitPicker()
    viewport.addEventListener('resize',fitPicker)
    viewport.addEventListener('scroll',fitPicker)
    dialog.addEventListener('close',()=>{
      viewport.removeEventListener('resize',fitPicker)
      viewport.removeEventListener('scroll',fitPicker)
      dialog.style.removeProperty('--keyboard-offset')
      dialog.style.removeProperty('--visible-height')
    },{once:true})
  }
  function highlight(index){
    const prev=results.children[cursor]
    if(prev)prev.setAttribute('aria-selected','false')
    cursor=index
    const next=results.children[index]
    if(next){
      next.setAttribute('aria-selected','true')
      input.setAttribute('aria-activedescendant',next.id)
      next.scrollIntoView({block:'nearest'})
    }else input.removeAttribute('aria-activedescendant')
  }
  function select(index){
    if(!items[index]||!canEdit())return
    answers[field]=items[index]
    dialog.close()
    paint()
    quiz.querySelector('[data-action=search][data-field="'+CSS.escape(field)+'"]')?.focus({preventScroll:true})
  }
  input.oninput=()=>{
    const query=library.norm(input.value)
    items=library.searchOptions(field,input.value)
    $('found').textContent=items.length?'匹配 '+items.length+' 项 · 选择一项填入':'没有匹配项，请换个关键词'
    results.innerHTML=items.map((v,i)=>'<div role="option" aria-selected="false" id="choice'+i+'" data-pos="'+i+'">'+esc(v)+'</div>').join('')
    results.scrollTop=0
    const exact=items.findIndex(v=>query?library.norm(v)===query:v===answers[field])
    highlight(Math.max(0,exact))
  }
  input.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229)return
    if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return
    e.preventDefault()
    e.stopPropagation()
    if(e.key==='Enter')select(cursor)
    else highlight(Math.max(0,Math.min(items.length-1,cursor+(e.key==='ArrowDown'?1:-1))))
  }
  results.onclick=e=>{
    const item=e.target.closest('[data-pos]')
    if(item)select(Number(item.dataset.pos))
  }
  input.focus()
  input.oninput()
  updateTime()
}
