"use strict"

// The same catalogue is used under file://, at a domain root and in a subdirectory.
function createStaticQuiz(db, storage, endpoint="") {
  if (endpoint && new URL(endpoint).protocol!=="https:") throw Error("请使用 HTTPS 解析接口")
  const {songs, title, category, categories, groups, fixed, pools, points, extra, penalty} = db
  const ids = Object.keys(songs)
  const library = (typeof module==="undefined" ? createLibrary : require("./library.js"))(db,endpoint)
  const key = "sg.static.v3." + (endpoint ? "msr" : "prts")
  const normalize = str => str.normalize("NFKC").replace(/\s+/g,"").toLowerCase()
  const pick = list => list[Math.floor(Math.random()*list.length)]
  function shuffle(list) {
    for (let i=list.length-1; i>0; i--) {
      const j=Math.floor(Math.random()*(i+1))
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const token = () => Math.random().toString(36).slice(2)+Date.now().toString(36)
  const examples = Object.fromEntries(categories.map(c => [c, ids.filter(id => songs[id].fields?.[category].includes(c))]))
  const related = new Map()
  for (const {name,root} of Object.values(songs)) {
    if (!related.has(root)) related.set(root,new Set())
    related.get(root).add(normalize(name))
  }

  let game
  function counts() {
    return {mixed:library.filter("mixed").length, title:library.filter("title").length}
  }
  function available() {
    return library.capacity(game.deck.filter(id=>!game.used.includes(songs[id].root)))
  }
  function media() {
    if (!game || game.stage==="end") return []
    const urls = songs[game.cid].media
    if (!endpoint) return urls
    const url = new URL(endpoint)
    url.searchParams.set("cid", game.cid)
    return [url.href,...urls]
  }
  function choices(field, accepted, cid) {
    if (fixed[field]) return fixed[field]
    const song = songs[cid]
    const excluded = field===title ? related.get(song.root) : new Set(accepted.map(normalize))
    const pool = pools[field].filter(name => name.length<=36 && !excluded.has(normalize(name)) &&
      (field!==title || name.toLowerCase().includes("instrument")===song.instrumental))
    const options = []
    for (const name of shuffle(pool)) {
      if (!options.some(v=>normalize(v)===normalize(name))) options.push(name)
      if (options.length===3) break
    }
    return shuffle([...options,pick(accepted)])
  }
  function nextRound() {
    let cid
    do {
      cid = game.deck.pop()
      if (!cid) throw Error("题库中暂无可用曲目")
    } while (game.used.includes(songs[cid].root))
    game.used.push(songs[cid].root)
    const song=songs[cid]
    const details = {}
    if (game.mode==="mixed") {
      for (const c of categories) {
        const source = song.fields[category].includes(c) ? cid : pick(examples[c])
        details[c] = Object.entries(songs[source].fields)
          .filter(([label]) => groups[label]===c)
          .map(([label,values]) => ({id:label, options:choices(label,values,source)}))
      }
    }
    // In search mode, even optional prompts are identical across all tracks.
    if (game.mode==="fill") {
      for (const c of categories) {
        details[c]=Object.keys(groups).filter(k=>groups[k]===c).map(id=>({id}))
      }
    }
    Object.assign(game,{cid, round:token(), stage:"guess", started:null, offset:game.fromStart ? 0 : .08+.82*Math.random(),
                        names:game.mode==="fill" ? [] : choices(title,[song.name],cid), groups:details})
  }
  function begin({mode,length,seconds,limit=60,bank={},fromStart=false}) {
    if (typeof mode!=="string" || !Object.hasOwn(library.modes,mode) ||
        !Number.isInteger(length) || length<1 || length>100 ||
        !Number.isInteger(seconds) || seconds<1 || seconds>60 ||
        !Number.isInteger(limit) || (limit!==0 && (limit<5 || limit>600))) {
      throw Error("无效的游戏设置")
    }
    const deck=shuffle(library.filter(mode,bank))
    if (!deck.length) throw Error("请先选择有可用曲目的题库")
    game={game:token(),mode,length:Math.min(length,library.capacity(deck)),seconds,limit,fromStart,
          bankLabel:library.describe(bank),
          deck,used:[],history:[]}
    nextRound()
  }
  function remaining() {
    if (!game.limit) return null
    return game.started===null ? game.limit : Math.max(0,game.limit-(Date.now()-game.started)/1000)
  }
  function grade(answers) {
    const cost=game.mode==="mixed" ? penalty : 0
    const song=songs[game.cid]
    const selected = [...new Set(answers[category]||[])].filter(c=>categories.includes(c))
    const fields = {[title]:[song.name], ...(game.mode==="title" ? {} : song.fields)}
    const details = Object.entries(fields).map(([label,correct]) => {
      if (label===category) {
        const hits=selected.filter(c=>correct.includes(c)).length
        const gain=hits ? points+(hits-1)*extra : 0
        return {label, correct, value:selected, possible:points+(correct.length-1)*extra,
                points:gain-cost*(selected.length-hits)}
      }
      const group=groups[label]
      const options=game.mode==="fill" ? library.options[label] : label===title ? game.names :
        game.groups[group].find(f=>f.id===label)?.options
      const active=label===title || selected.includes(group)
      const value=active && options && options.includes(answers[label]) ? answers[label] : null
      return {label, correct, value, possible:points, points:value ? (correct.includes(value)?points:-cost) : 0}
    })
    game.history.push({name:song.name, album:song.album, wiki:song.wiki, timedOut:!!game.limit && remaining()===0,
      url:"https://monster-siren.hypergryph.com/music/"+game.cid, details,
      score:details.reduce((n,d)=>n+d.points,0), possible:details.reduce((n,d)=>n+d.possible,0)})
    game.stage="result"
  }
  function view() {
    const {game:id, round, stage, mode, length, seconds, offset, history, started, names, groups} = game
    const scores=history.map(r=>r.score)
    const state = {game:id,round,stage,mode,length,seconds,offset,scores,
      total:scores.reduce((n,v)=>n+v,0), limit:game.limit,number:history.length+Number(stage==="guess")}
    if (stage==="guess") Object.assign(state,{names,groups,remaining:remaining(),started:started!==null,canReplace:started===null && available()>0})
    if (stage==="result") state.result=history.at(-1)
    if (stage==="end") Object.assign(state,{history,bankLabel:game.bankLabel,fromStart:game.fromStart})
    return state
  }
  function request(action, data) {
    if (action==="new") begin(data)
    else if (action==="resume") {
      let saved
      try { saved = JSON.parse(storage?.getItem(key)) } catch {}
      // Never restore a removed song after a catalogue refresh.
      if (!saved || saved.game!==data.game || !library.eligible(saved.cid,saved.mode)) return null
      game=saved
      game.limit??=60
      game.deck=game.deck.filter(id=>library.eligible(id,game.mode))
      game.length=Math.min(game.length,game.history.length+Number(game.stage==="guess")+available())
    } else if (game && data.game===game.game && data.round===game.round && data.stage===game.stage) {
      if (game.stage==="result" && action==="next") {
        if (game.history.length===game.length) game.stage="end"
        else nextRound()
      } else if (game.stage==="guess") {
        if (action==="start" && game.started===null) game.started=Date.now()
        if (action==="replace" && game.started===null && available()) {
          game.length=Math.min(game.length,game.history.length+available())
          nextRound()
        }
        if (action==="submit" && game.started!==null) grade(data.answers)
      }
    }
    try { storage?.setItem(key,JSON.stringify(game)) } catch {}
    return view()
  }
  return {request,counts,media,endpoint,library}
}

if (typeof document!=="undefined") {
  let storage
  try { storage=window.sessionStorage } catch {}
  window.SirenStatic=createStaticQuiz(JSON.parse(document.getElementById("catalog").textContent),storage,window.SIREN_RESOLVER || "")
}
if (typeof module!=="undefined") module.exports=createStaticQuiz
