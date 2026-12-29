"use strict"

// A review reads the completed game's graded answers, never the current filters.
// Unlike the public PNG report, this model contains spoilers and stays in the tab.
function createScoreReview(history){
  const all=history.map(({name,score,possible},i)=>({number:i+1,name,score,possible}))
  const missed=all.filter(r=>r.score!==r.possible)
  const fields=new Map(),groups=new Map()
  function add(table,label,entry){
    if(!table.has(label))table.set(label,{label,score:0,possible:0,correct:0,count:0,blank:0})
    const row=table.get(label)
    row.count++
    row.score+=entry.points
    row.possible+=entry.possible
    if(entry.points===entry.possible)row.correct++
    if(!entry.value||!entry.value.length)row.blank++
  }
  for(const round of history){
    for(const entry of round.details){
      add(fields,entry.label,entry)
      const group=entry.label==='曲目名称'?'歌名':entry.label==='曲目分类'?'分类':'出处'
      add(groups,group,entry)
    }
  }
  const stats={
    perfect:all.length-missed.length,missed:missed.length,
    partial:missed.filter(r=>r.score>0).length,
    zero:missed.filter(r=>r.score===0).length,
    negative:missed.filter(r=>r.score<0).length,
    timedOut:history.filter(r=>r.timedOut).length,
    fields:[...fields.values()],groups:[...groups.values()]
  }
  let kind='summary',onlyMissed=false,number=1
  function view(){
    const choices=onlyMissed?missed:all
    const position=choices.findIndex(r=>r.number===number)+1
    return {...stats,kind,onlyMissed,choices,number,position,count:choices.length,
      current:history[number-1],hasPrev:position>1,hasNext:position<choices.length}
  }
  function change(action,value){
    const {choices,position}=view()
    if(action==='summary'||action==='detail')kind=action
    if(action==='missed'){
      onlyMissed=!!value&&missed.length>0
      if(onlyMissed){
        number=(missed.find(r=>r.number>=number)||missed[0]).number
      }
    }
    if(action==='jump'&&Number.isInteger(value)&&value>0&&value<=all.length){
      kind='detail'
      number=value
      if(!choices.some(r=>r.number===value))onlyMissed=false
    }
    if(kind==='detail'&&(action==='prev'||action==='next')){
      const target=choices[action==='next'?position:position-2]
      if(target)number=target.number
    }
    return view()
  }
  return {view,change}
}

function bindScoreReview(root,history,report,renderView){
  const review=createScoreReview(history)
  const draw=state=>renderView(report,state)
  const show=(action,value,source)=>{
    const next=review.change(action,value)
    draw(next)
    // Replacing an individual answer must not send keyboard focus to the page top.
    if(source&&(!source.isConnected||source.disabled)){
      const control=name=>root.querySelector('[data-review="'+name+'"]:not(:disabled)')
      const opposite=action==='next'?'prev':'next'
      const target=control(action)||control(opposite)||control('jump')||control(next.kind)
      target?.focus({preventScroll:true})
    }
  }
  function click(e){
    const b=e.target.closest('button[data-review]')
    if(b&&!b.disabled)show(b.dataset.review,Number(b.dataset.number),b)
  }
  function change(e){
    const input=e.target
    if(input.matches('select[data-review="jump"]'))show('jump',Number(input.value),input)
    if(input.matches('input[data-review="missed"]'))show('missed',input.checked,input)
  }
  function keydown(e){
    if(root.hidden||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||review.view().kind!=='detail')return
    if(document.querySelector('dialog[open]')||e.target.matches('select,input,textarea,[contenteditable]'))return
    const action=e.key==='ArrowLeft'?'prev':'next'
    if(!root.querySelector('button[data-review="'+action+'"]:enabled'))return
    e.preventDefault()
    show(action,null,e.target.closest('button[data-review]'))
  }
  draw(review.view())
  root.addEventListener('click',click)
  root.addEventListener('change',change)
  document.addEventListener('keydown',keydown)
  return ()=>{
    root.removeEventListener('click',click)
    root.removeEventListener('change',change)
    document.removeEventListener('keydown',keydown)
  }
}
if(typeof module!=='undefined')module.exports=createScoreReview
