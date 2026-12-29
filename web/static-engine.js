"use strict"

// The same catalogue is used under file://, at a domain root and in a subdirectory.
function createStaticQuiz(db, storage, endpoint="") {
  if (endpoint && new URL(endpoint).protocol!=="https:") throw Error("请使用 HTTPS 解析接口")
  const {songs, title, category, categories, groups, fixed, pools, points, extra, penalty} = db
  const ids = Object.keys(songs)
  const key = "sg.static.v2." + (endpoint ? "msr" : "prts")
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
  const playable = mode => ids.filter(id =>
    (endpoint || songs[id].media.length) && (mode==="title" || songs[id].fields))
  function counts() {
    return {mixed:playable("mixed").length, title:playable("title").length}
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
    Object.assign(game,{cid, round:token(), stage:"guess", started:null, offset:.08+.82*Math.random(),
                        names:choices(title,[song.name],cid), groups:details})
  }
  function begin({mode,length,seconds}) {
    if (!["mixed","title"].includes(mode) || ![5,10,20].includes(length) || ![10,15,30].includes(seconds)) {
      throw Error("无效的游戏设置")
    }

    game={game:token(), mode, length, seconds, deck:shuffle(playable(mode)), used:[], history:[]}
    nextRound()
  }
  function remaining() {
    return game.started===null ? 60 : Math.max(0,60-(Date.now()-game.started)/1000)
  }
  function grade(answers) {
    const song=songs[game.cid]
    const selected = [...new Set(answers[category]||[])].filter(c=>categories.includes(c))
    const fields = {[title]:[song.name], ...(game.mode==="mixed" ? song.fields : {})}
    const details = Object.entries(fields).map(([label,correct]) => {
      if (label===category) {
        const hits=selected.filter(c=>correct.includes(c)).length
        const gain=hits ? points+(hits-1)*extra : 0
        return {label, correct, value:selected, possible:points+(correct.length-1)*extra,
                points:gain-penalty*(selected.length-hits)}
      }
      const group=groups[label]
      const options=label===title ? game.names :
        (selected.includes(group) && game.groups[group].find(f=>f.id===label)?.options)
      const value=options && options.includes(answers[label]) ? answers[label] : null
      return {label, correct, value, possible:points, points:value ? (correct.includes(value)?points:-penalty) : 0}
    })
    game.history.push({name:song.name, album:song.album, wiki:song.wiki, timedOut:remaining()<.35,
      url:"https://monster-siren.hypergryph.com/music/"+game.cid, details,
      score:details.reduce((n,d)=>n+d.points,0), possible:details.reduce((n,d)=>n+d.possible,0)})
    game.stage="result"
  }
  function view() {
    const {game:id, round, stage, mode, length, seconds, offset, history, started, names, groups} = game
    const scores=history.map(r=>r.score)
    const state = {game:id,round,stage,mode,length,seconds,offset,scores,
      total:scores.reduce((n,v)=>n+v,0), number:history.length+Number(stage==="guess")}
    if (stage==="guess") Object.assign(state,{names,groups,remaining:remaining(),started:started!==null})
    if (stage==="result") state.result=history.at(-1)
    if (stage==="end") state.history=history
    return state
  }
  function request(action, data, settings) {
    if (action==="new") begin(data)
    else if (action==="resume") {
      let saved
      try { saved = JSON.parse(storage?.getItem(key)) } catch {}
      // Never restore a removed song after a catalogue refresh.
      if (saved && saved.game===data.game && songs[saved.cid] && (endpoint || songs[saved.cid].media.length) &&
          (saved.mode==="title" || songs[saved.cid].fields)) {
        game=saved
        game.deck=game.deck.filter(id=>songs[id] && (endpoint || songs[id].media.length) && (game.mode==="title" || songs[id].fields))
      } else begin(settings)
    } else if (game && data.game===game.game && data.round===game.round && data.stage===game.stage) {
      if (game.stage==="result" && action==="next") {
        if (game.history.length===game.length) game.stage="end"
        else nextRound()
      } else if (game.stage==="guess") {
        if (action==="start" && game.started===null) game.started=Date.now()
        if (action==="replace" && game.started===null) nextRound()
        if (action==="submit" && game.started!==null) grade(data.answers)
      }
    }
    try { storage?.setItem(key,JSON.stringify(game)) } catch {}
    return view()
  }
  return {request,counts,media,endpoint}
}

if (typeof document!=="undefined") {
  let storage
  try { storage=window.sessionStorage } catch {}
  window.SirenStatic=createStaticQuiz(JSON.parse(document.getElementById("catalog").textContent),storage,window.SIREN_RESOLVER || "")
}
if (typeof module!=="undefined") module.exports=createStaticQuiz
