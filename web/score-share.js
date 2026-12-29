"use strict"

// Only these public fields reach the renderer and the system share sheet.
function scoreReport(state, modes, now=new Date()){
  const rounds=state.history.map(({score,possible,timedOut})=>({score,possible,timedOut}))
  const dateLabel=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
  return {
    mode:state.mode,modeLabel:modes[state.mode],bankLabel:state.bankLabel||'本局题库',
    total:state.total,possible:rounds.reduce((sum,r)=>sum+r.possible,0),
    length:rounds.length,perfect:rounds.filter(r=>r.score===r.possible).length,
    seconds:state.seconds,limit:state.limit,fromStart:!!state.fromStart,dateLabel,rounds,
    url:'https://whitrayhb.github.io/SirenGuesser/'
  }
}

function scoreActions(result, blob, env){
  const nav=env.navigator
  const filename='SirenGuesser-'+result.dateLabel+'-'+result.mode+'-'+result.total+'pts.png'
  const message={
    title:'SirenGuesser · 明日方舟猜歌',
    text:result.modeLabel+' · '+result.bankLabel+'，我拿到了 '+result.total+' / '+result.possible+
      ' 分，完整答对 '+result.perfect+' / '+result.length+' 首。',
    url:result.url
  }
  const actions=[]
  const canShare=data=>{
    try{return typeof nav.share==='function' && nav.canShare(data)}catch{return false}
  }
  if(blob && typeof nav.share==='function' && typeof nav.canShare==='function' && typeof env.File==='function'){
    try{
      const image={files:[new env.File([blob],filename,{type:'image/png'})]}
      if(canShare(image))actions.push({label:'分享战绩',run:()=>nav.share(image)})
    }catch{} // Some embedded browsers expose File without a usable constructor.
  }
  try{
    if(blob && typeof nav.clipboard?.write==='function' && typeof env.ClipboardItem==='function' &&
       env.ClipboardItem.supports?.('image/png')!==false){
      actions.push({label:'复制图片',run:()=>{
        const item=new env.ClipboardItem({'image/png':blob})
        return nav.clipboard.write([item])
      }})
    }
  }catch{} // A restricted clipboard should not disable saving the PNG.
  if(typeof nav.share==='function' && (!nav.canShare || canShare(message))){
    actions.push({label:'分享文字',run:()=>nav.share(message)})
  }
  return {filename,actions}
}

function saveScoreImage(blob,filename){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=filename
  document.body.append(link)
  try{link.click()}finally{
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}

// Encode before enabling the buttons so an actual click can immediately call
// share() or clipboard.write() while the browser still has user activation.
function bindScoreShare(root,result,draw,notify){
  const save=root.querySelector('[data-action="save-score"]')
  const share=root.querySelector('[data-action="share-score"]')
  const preview=root.querySelector('[data-score-preview]')
  let disposed=false,blob,filename,actions=[]
  function label(button,text){
    const target=button.querySelector('[data-score-label]')||button
    target.textContent=text
    button.setAttribute('aria-label',text)
  }
  function updateShare(){
    share.hidden=!actions.length
    share.disabled=!actions.length
    if(actions.length)label(share,actions[0].label)
  }
  async function prepare(){
    save.disabled=share.disabled=true
    label(save,'生成中…')
    try{
      await document.fonts?.ready
      if(disposed)return
      const canvas=document.createElement('canvas')
      draw(canvas,result)
      const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(disposed)return
      if(!png?.size||png.type!=='image/png')throw Error('PNG unavailable')
      blob=png
      if(preview){
        preview.replaceChildren(canvas)
        preview.hidden=false
      }
    }catch{
      if(disposed)return
      if(preview)preview.hidden=true
      notify('战绩图生成失败，请点击重试')
    }
    const available=scoreActions(result,blob,window)
    filename=available.filename
    actions=available.actions
    label(save,blob?'保存 PNG':'重新生成')
    save.disabled=false
    updateShare()
  }
  save.onclick=()=>{
    if(disposed||save.disabled)return
    if(!blob)return prepare()
    try{saveScoreImage(blob,filename)}
    catch{notify('无法保存图片，请检查浏览器下载权限')}
  }
  share.onclick=async()=>{
    if(disposed||share.disabled)return
    const action=actions[0]
    share.disabled=true
    try{
      await action.run()
      if(!disposed&&action.label==='复制图片')notify('战绩图已复制，可以粘贴给朋友了')
    }catch(error){
      if(disposed||error?.name==='AbortError')return
      // Never copy, download or open another dialog on the user's behalf.
      if(actions.length>1)actions.shift()
      const fallback=actions[0]!==action?'试试「'+actions[0].label+'」':blob?'请保存 PNG 后分享':'请重新生成图片'
      notify(action.label+'失败，'+fallback)
    }finally{
      if(!disposed)updateShare()
    }
  }
  prepare()
  return ()=>{
    disposed=true
    save.onclick=share.onclick=null
    root.replaceChildren()
  }
}

if(typeof module!=='undefined')module.exports={scoreReport,scoreActions,bindScoreShare}
