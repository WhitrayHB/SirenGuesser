"use strict"
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {File}=require('node:buffer')
const createQuiz=require('../web/static-engine.js')
const {scoreReport,scoreActions,bindScoreShare}=require('../web/score-share.js')
const page=fs.readFileSync(__dirname+'/../docs/index.html','utf8')
for(const src of ['score-card.js','score-share.js']){
  assert.ok(page.includes(fs.readFileSync(__dirname+'/../web/'+src,'utf8').replaceAll('\r\n','\n').trim()),src)
}
const db=JSON.parse(page.match(/id="catalog">([^<]+)/)[1])
const storage={getItem(){return this.json},setItem(key,value){this.json=value}}
const makeGame=()=>createQuiz(db,storage,'https://example.invalid/song.php')
const start=makeGame().request('new',{
  mode:'mixed',length:10,bank:{include:['048713']},seconds:3,limit:0,fromStart:true
})
const engine=makeGame()
const restored=engine.request('resume',start)
const playing=engine.request('start',restored)
const submitted=engine.request('submit',{...playing,answers:{[db.category]:['活动曲']}})
const end=engine.request('next',submitted)
const report=scoreReport(end,engine.library.modes,new Date(2026,0,3,0,5))
assert.deepEqual(report,{
  dateLabel:'2026-01-03',mode:'mixed',modeLabel:'猜信息',bankLabel:'导入题库',
  total:-5,possible:65,length:1,perfect:0,fromStart:true,limit:0,seconds:3,
  rounds:[{score:-5,possible:65,timedOut:false}],url:'https://whitrayhb.github.io/SirenGuesser/'
})
const many=Array.from({length:50},(_,i)=>({possible:10,score:i%2?10:0,timedOut:i%2===0}))
const long=scoreReport({...end,total:250,history:many},engine.library.modes)
assert.equal(long.possible,500)
assert.equal(long.perfect,25)
assert.equal(long.length,50)
const png=new Blob(['sample'],{type:'image/png'})
const nav={share(){},canShare(){return true},clipboard:{write(){}}}
const environment={navigator:nav,File,ClipboardItem:class{}}
const getLabels=env=>scoreActions(report,png,env).actions.map(a=>a.label)
assert.deepEqual(getLabels(environment),['分享战绩','复制图片','分享文字'])
assert.deepEqual(getLabels({...environment,File:class{constructor(){throw Error('unsupported')}}}),['复制图片','分享文字'])
assert.deepEqual(getLabels({...environment,ClipboardItem:class{static supports(){return false}}}),['分享战绩','分享文字'])
assert.deepEqual(getLabels({navigator:{}}),[])
assert.deepEqual(getLabels({navigator:{share(){}}}),['分享文字'])
assert.deepEqual(getLabels({navigator:{share(){},canShare(){throw Error('blocked')}}}),[])
assert.deepEqual(getLabels({...environment,navigator:{...nav,canShare:p=>!p.files}}),['复制图片','分享文字'])

// A failed export can be retried. A cancelled share is never a copy request.
function button(){
  return {disabled:true,querySelector(){return this},setAttribute(){}}
}
const tick=()=>new Promise(resolve=>setImmediate(resolve))
async function exercise(){
  const save=button(),share=button(),notifications=[],calls=[]
  const root={
    querySelector(selector){return selector.includes('save-score')?save:selector.includes('share-score')?share:null},
    replaceChildren(){}
  }
  global.window=environment
  global.document={createElement:()=>({toBlob(callback){callback(png)}})}
  let failed=true
  const draw=()=>{if(failed)throw Error('no canvas')}
  const dispose=bindScoreShare(root,report,draw,msg=>notifications.push(msg))
  await tick()
  assert.equal(save.textContent,'重新生成')
  failed=false
  await save.onclick()
  assert.equal(save.textContent,'保存 PNG')
  assert.equal(share.textContent,'分享战绩')
  nav.share=async data=>{
    calls.push(data)
    throw Object.assign(Error(),{name:calls.length===1?'AbortError':'NotAllowedError'})
  }
  nav.clipboard.write=async data=>{calls.push(data)}
  await share.onclick()
  assert.equal(calls.length,1)
  assert.equal(calls[0].files[0].type,'image/png')
  assert.ok(calls[0].files[0].name.endsWith('.png'))
  assert.equal(share.textContent,'分享战绩')
  assert.equal(notifications.length,1)
  await share.onclick()
  assert.equal(calls.length,2)
  assert.equal(share.textContent,'复制图片')
  await share.onclick()
  assert.equal(calls.length,3)
  dispose()
  assert.equal(share.onclick,null)
  // A pending render must not overwrite a newer game's controls.
  let draws=0
  const close=bindScoreShare(root,report,()=>draws++,()=>{})
  close()
  await tick()
  assert.equal(draws,0)
}
exercise().then(()=>console.log('Score report, privacy, share capabilities, retry and cancellation passed.'))
  .catch(error=>{console.error(error);process.exitCode=1})
