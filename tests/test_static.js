"use strict"
const assert = require("node:assert/strict")
const fs = require("node:fs")
const createQuiz = require("../web/static-engine.js")
const load = path => fs.readFileSync(__dirname + "/../" + path,"utf8")
const page = load("docs/index.html")
const db = JSON.parse(page.match(/<script type="application\/json" id="catalog">([^<]+)<\/script>/)[1])
const configured = load("docs/config.js").match(/SIREN_RESOLVER\s*=\s*"([^"]*)"/)[1]
const endpoint = configured || "https://example.invalid/song.php"
const questions = JSON.parse(load("data/questions.json"))
const tracks = JSON.parse(load("data/tracks.json"))
assert.equal(Object.keys(db.songs).length,tracks.length)
assert.ok(page.includes('src="./config.js"'))
// GitHub Pages serves the game in a subdirectory. The build must inline its UI assets.
assert.ok(!/\b(?:src|href)="\//.test(page))
assert.ok(page.includes(load("web/texture.js").replaceAll("\r\n","\n")))
assert.ok(!page.includes("127.0.0.1") && !page.includes(".hycdn.cn/"))
assert.ok(!page.includes("/api/play") && !page.includes("/listen/") && !page.includes('accept="audio'))
assert.ok(page.includes('type="file" accept=".json,application/json"'))
assert.ok(endpoint.startsWith("https://"))
const target = new URL(endpoint)
assert.ok(!target.username && !target.password && !target.search && !target.hash)
const config = {mode:"mixed",length:20,seconds:15}
const store = {setItem(k,v){this.last=JSON.parse(v)}, getItem(){return JSON.stringify(this.last)}}
const quiz = createQuiz(db,store,endpoint)
const fallback = createQuiz(db,store)
assert.deepEqual(quiz.counts(), {mixed:Object.keys(questions).length,title:tracks.length})
assert.ok(fallback.counts().mixed>20 && fallback.counts().title<quiz.counts().title)
const route = cid => endpoint + "?cid=" + cid

function draw(cid,mode) {
  // Feed the end of the previous round through the production resume path.
  store.last = {game:"fixture",round:"previous",stage:"result",length:5,seconds:15,mode,
                cid,deck:[cid],used:[],history:[],started:null}
  const prev=quiz.request("resume",{game:"fixture"},config)
  const s=quiz.request("next",prev)
  assert.equal(quiz.media()[0],route(cid))
  assert.equal(s.names.length,4)
  assert.equal(new Set(s.names).size,4)
  assert.ok(s.names.includes(db.songs[cid].name))
  assert.equal(s.remaining,60)
  assert.deepEqual(Object.keys(s.groups),mode==="mixed"?db.categories:[])
  for (const fields of Object.values(s.groups)) assert.ok(fields.length>0)
  return quiz.request("start",s)
}
for (const {cid,name} of tracks) {
  const check = (mode,answers,possible) => {
    const s=draw(cid,mode)
    if (mode==="mixed") {
      for (const [field,accepted] of Object.entries(db.songs[cid].fields)) {
        if (field===db.category) { answers[field]=accepted; continue }
        const candidates=s.groups[db.groups[field]].find(v=>v.id===field).options
        const answer=candidates.find(x=>accepted.includes(x))
        assert.ok(answer,cid+" "+field)
        answers[field]=answer
      }
    }
    const submitted = {...s,answers}
    const res=quiz.request("submit",submitted)
    assert.equal(res.result.score,possible,cid)
    assert.equal(res.result.possible,possible,cid)
    assert.equal(quiz.request("submit",submitted).total,possible)
  }
  check("title",{[db.title]:name},10)
  if (questions[cid]) check("mixed",{[db.title]:name},Object.values(questions[cid]).reduce((n,s)=>n+s.points,0))
}

const original=Date.now
let now=1800000000000
Date.now=()=>now
let s=draw("048713","mixed")
now+=22000
assert.equal(quiz.request("start",s).remaining,38)
const resumed=createQuiz(db,store,endpoint)
const r=resumed.request("resume",s,config)
assert.equal(r.remaining,38)
assert.equal(s.offset,r.offset)
assert.deepEqual(s.groups,r.groups)
now+=38001
const result=resumed.request("submit",{...r,answers:{[db.category]:["角色 EP","集成战略","活动曲","角色 EP"], [db.title]:"Endospore"}}).result
assert.equal(result.score,20)
assert.equal(result.possible,65)
assert.ok(result.timedOut)
Date.now=original

s=draw("306858","mixed")
const incorrect = quiz.request("submit",{...s,answers:{[db.title]:s.names.find(n=>n!=="Boiling Blood"),[db.category]:["活动曲"]}})
assert.equal(incorrect.total,-10)
for(const engine of [quiz,fallback]) {
  for(const mode of ["mixed","title"]) {
    let g=engine.request("new",{...config,mode})
    const used=new Set()
    for (let i=1;i<=20;i++) {
      assert.equal(g.number,i)
      const root=db.songs[store.last.cid].root
      assert.ok(!used.has(root))
      used.add(root)
      assert.ok(engine.media().every(url=>url.startsWith("https://")))
      g=engine.request("start",g)
      g=engine.request("submit",{...g,answers:{}})
      assert.equal(g.total,0)
      g=engine.request("next",g)
    }
    assert.equal(g.stage,"end")
    assert.equal(g.history.length,20)
  }
}
const lib=quiz.library
const setup={library:lib}
require("node:vm").runInNewContext(load("web/setup.js"),setup)
const defaults=setup.defaultSettings()
assert.equal(defaults.mode,"fill")
assert.equal(defaults.bank.preset,"event")
const quickMenu=setup.presetOptions(defaults.mode,defaults.bank)
assert.deepEqual([...quickMenu.matchAll(/value="([^"]+)"/g)].map(m=>m[1]),["all","event","ep","rogue"])
assert.match(quickMenu,/value="event" selected>活动曲/)
assert.ok(!quickMenu.includes("首"))
assert.equal((setup.presetOptions("fill",{},true).match(/<option /g)||[]).length,lib.presets.length)
assert.match(setup.presetOptions("fill",{preset:"boss"}),/value="boss" selected>BOSS 战/)
assert.match(setup.presetOptions("fill",{include:["048713"]}),/selected value="custom">导入题库/)
const all=lib.filter("title")
const mixed=lib.filter("mixed")
assert.deepEqual(lib.filter("fill"),mixed)
const movements=JSON.parse(load("data/movements.json")).groups
assert.deepEqual(new Set(lib.facets.movements),new Set(Object.keys(movements)))
for(const [name,{events,aliases}] of Object.entries(movements)){
  const linked=lib.eventsForMovement(name)
  const songs=lib.filter("title",{movements:name})
  assert.ok(songs.length>0,name)
  assert.ok(events.every(event=>linked.includes(event)),name)
  for(const query of [name,...aliases]){
    const results=new Set(lib.filter("title",{query}))
    assert.ok(songs.every(id=>results.has(id)),query)
    for(const field of ["所属活动","关联活动"]){
      const options=lib.searchOptions(field,query)
      assert.ok(linked.every(event=>options.includes(event)),query+" "+field)
    }
  }
}
const sui=movements["岁岁今朝"].events
assert.ok(sui.every(event=>lib.searchOptions("所属活动","岁").includes(event)))
assert.deepEqual(lib.searchOptions("关联活动","岁家 春分"),["春分"])
assert.ok(lib.searchOptions("所属活动","大炎").includes("将进酒先导 PV"))
assert.ok(lib.searchOptions("所属活动","叙拉古").includes("十字路口"))
assert.ok(!lib.searchOptions(db.title,"岁家").includes("春分"))
assert.ok(!lib.options["所属活动"].includes("岁岁今朝"))
assert.ok(lib.filter("mixed",{movements:"岁岁今朝",events:"春分"}).includes("125084"))
assert.ok(lib.filter("title",{query:"岁家 春分"}).includes("514557"))
assert.deepEqual(lib.searchOptions("所属活动","黄铁行动"),["危机合约·黄铁行动"])
assert.equal(lib.searchOptions("所属活动","危机合约").length,18)
assert.equal(lib.filter("title",{query:"危机合约"}).length,46)
assert.equal(lib.capacity(["232226","880398"]),1)
const movementCsv=lib.csv(["125084"])
assert.ok(movementCsv.includes('"乐章"') && movementCsv.includes('"岁岁今朝"') && movementCsv.includes('"春分"'))
for(const [preset] of lib.presets){
  const list=lib.filter("title",{preset})
  assert.ok(list.length>0,preset)
  const shared=lib.unpack(lib.pack("title",list))
  assert.deepEqual(lib.filter(shared.mode,shared.spec),list)
}
const endo="048713"
assert.deepEqual(lib.filter("fill",{preset:"cross",query:"ENDo SPore",categories:["角色 EP"],cast:"水月",ending:"四结局"}),[endo])
assert.deepEqual(lib.filter("mixed",{include:[endo],exclude:[endo]}),[])
assert.equal(lib.filter("mixed",{cast:"水月",query:"no such title 000000"}).length,0)
assert.ok(lib.filter("mixed",{categories:["活动曲","角色 EP"]}).length>=lib.filter("mixed",{preset:"event"}).length)
assert.ok(lib.options[db.title].length>=new Set(tracks.map(t=>t.name)).size)
for (const text of ["false","bad json","[]",lib.pack("mixed",[]),lib.pack("title",["javascript:alert(1)"]),
  lib.pack("bad",[endo]),lib.pack(["fill"],[endo]),lib.pack("title",["000000"])])assert.throws(()=>lib.unpack(text))
const shared=lib.unpack(lib.pack("fill",[endo,"000000"]))
assert.equal(shared.skipped,1)
assert.deepEqual(shared.spec.include,[endo])
const csv=lib.csv([endo])
assert.ok(csv.startsWith("\uFEFF")&&csv.includes('"Endospore"')&&csv.includes('"048713"'))
const song=db.songs[endo],oldName=song.name
song.name='=1+"test"'
assert.ok(lib.csv([endo]).includes("\"'=1+\"\"test\"\"\""))
song.name=oldName

function one(id,mode,options={}){
  const g=quiz.request("new",{...config,mode,bank:{include:[id]},...options})
  assert.equal(g.length,1)
  assert.ok(!g.canReplace)
  return quiz.request("start",g)
}
s=one("125084","fill")
const spring=quiz.request("submit",{...s,answers:{[db.category]:["活动曲"],"所属活动":"岁家"}})
assert.equal(spring.result.details.find(d=>d.label==="所属活动").points,0)
s=one(endo,"title")
assert.equal(quiz.request("submit",{...s,answers:{[db.title]:s.names.find(n=>n!==song.name)}}).total,0)
s=one(endo,"fill")
assert.equal(quiz.request("submit",{...s,answers:{[db.title]:"Boiling Blood",[db.category]:["活动曲"]}}).total,0)
s=one(endo,"fill")
assert.equal(quiz.request("submit",{...s,answers:{[db.title]:"Endospore",[db.category]:["角色 EP","集成战略","活动曲"],"MV 角色或组合":"水月"}}).total,35)
for(const id of mixed){
  const item=db.songs[id],g=one(id,"fill")
  assert.deepEqual(g.names,[])
  assert.deepEqual(Object.keys(g.groups),db.categories)
  const answers={[db.title]:item.name,[db.category]:item.fields[db.category]}
  for (const [field,values] of Object.entries(item.fields)){
    if(field===db.category)continue
    assert.ok(values.every(v=>lib.options[field].includes(v)),id+" "+field)
    assert.ok(g.groups[db.groups[field]].some(f=>f.id===field))
    answers[field]=values[0]
  }
  const result=quiz.request("submit",{...g,answers}).result
  assert.equal(result.score,result.possible,id+" fill")
  assert.equal(result.score,Object.values(questions[id]).reduce((n,f)=>n+f.points,0))
}
const pair=all.find(id=>db.songs[id].root!==id)
assert.equal(lib.capacity([pair,db.songs[pair].root]),1)
assert.throws(()=>quiz.request("new",{...config,bank:{include:[]}}))
assert.throws(()=>quiz.request("new",{...config,limit:-1}))
const small=quiz.request("new",{...config,bank:{include:[endo,"306858"]}})
assert.equal(small.length,2)
const replaced=quiz.request("replace",small)
assert.equal(replaced.length,1)
assert.equal(quiz.request("replace",replaced).round,replaced.round)

Date.now=()=>now
s=one(endo,"fill",{limit:10,seconds:3,fromStart:true})
assert.equal(s.offset,0)
assert.equal(s.remaining,10)
now+=10001
assert.ok(quiz.request("submit",{...s,answers:{}}).result.timedOut)
s=one(endo,"title",{limit:0,seconds:60})
now+=3600000
assert.equal(quiz.request("resume",s).remaining,null)
assert.equal(quiz.request("submit",{...s,answers:{}}).result.timedOut,false)
Date.now=original
console.log("All modes, scores, filters, sharing, timing and resume passed.",quiz.counts(),fallback.counts())
