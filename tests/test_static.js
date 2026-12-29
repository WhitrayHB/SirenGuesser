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
assert.ok(page.includes('src="./config.js"') && !page.includes('href="/'))
assert.ok(!page.includes("127.0.0.1") && !page.includes(".hycdn.cn/"))
assert.ok(!page.includes("/api/play") && !page.includes("/listen/") && !page.includes('type="file"'))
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
console.log("All question scores, negative and multi-select scores, timer, resume and 4 games passed.",quiz.counts(),fallback.counts())
