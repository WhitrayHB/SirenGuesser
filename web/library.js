"use strict"

// Keep all data decisions here so shared packs, previews and the actual draw agree.
function createLibrary(db, endpoint) {
  const {songs, title, category, categories, groups, eventKeywords={}} = db
  const ids = Object.keys(songs)
  const modes = {title:"猜歌名",mixed:"猜信息",fill:"填充信息"}
  const norm = s => s.normalize("NFKC").toLowerCase().replace(/[\s·_\-’']/gu,"")
  const tokens = s => s.trim().split(/\s+/).map(norm).filter(Boolean)
  const eventFields = ["所属活动","关联活动"]
  const hints = name => eventKeywords[name] || []
  const unique = values => [...new Set(values.filter(Boolean))]
  const sorted = values => unique(values).sort(new Intl.Collator("zh-CN",{numeric:true}).compare)
  const catalog = Object.create(null)
  const options = {[title]:sorted(ids.map(id=>songs[id].name))}
  for (const k of Object.keys(groups)) {
    options[k] = db.fixed[k] || sorted(ids.flatMap(id=>songs[id].fields?.[k] || []))
  }
  const labels = {movements:"乐章",events:"活动",album:"专辑",release:"发行类型",cast:"MV 角色或组合",place:"播放位置",
    theme:"集成战略主题",ending:"对应结局",home:"首页场景",year:"发行年份",artists:"艺术家",credits:"制作与演出",tags:"资料标签",version:"曲目版本",source:"试听来源"}
  // Include new categories from the question data without a second field mapping.
  const known=new Set(["所属活动","关联活动","活动内播放位置","主题内播放位置","MV 角色或组合","集成战略主题","对应结局","首页场景"])
  const additional=Object.keys(groups).filter(k=>!known.has(k))
  for(const k of additional)labels[k]=k
  for (const id of ids) {
    const s=songs[id], f=s.fields||{}, cats=f[category]||[]
    const facets={
      movements:s.movements||[],album:[s.album],release:[s.release||"其他发行"],events:unique([...s.events,...(f["所属活动"]||[]),...(f["关联活动"]||[])]),
      cast:unique([...s.cast,...(f["MV 角色或组合"]||[])]),
      place:[...(f["活动内播放位置"]||[]),...(f["主题内播放位置"]||[])],
      theme:f["集成战略主题"]||[],ending:f["对应结局"]||[],home:f["首页场景"]||[],
      year:s.date?[s.date.slice(0,4)]:[],credits:s.credits||[],tags:s.tags||[],
      artists:s.artists,version:[s.instrumental?"伴奏":"非伴奏"],source:[s.media.length?"有 PRTS 备用":"仅塞壬唱片"]
    }
    for(const k of additional)facets[k]=f[k]||[]
    const terms=[s.name,id,s.date,...cats,...s.stages,...Object.values(facets).flat(),...facets.events.flatMap(hints)]
    catalog[id]={cats,facets,search:norm(terms.join(" | "))}
  }
  options["MV 角色或组合"]=sorted([...options["MV 角色或组合"],...ids.flatMap(id=>songs[id].cast)])
  const facets=Object.fromEntries(Object.keys(labels).map(k=>[k,sorted(ids.flatMap(id=>catalog[id].facets[k]))]))
  for(const k of Object.keys(labels))if(!facets[k].length)delete labels[k]
  // Keep search hints separate from the actual values accepted by the scorer.
  for(const field of eventFields)options[field]=facets.events
  const eventIndex=new Map(facets.events.map(name=>[name,norm([name,...hints(name)].join(" | "))]))
  function searchOptions(field,query){
    if(!eventFields.includes(field)){
      const key=norm(query)
      return options[field].filter(name=>norm(name).includes(key))
    }
    const words=tokens(query)
    return options[field].filter(name=>words.every(word=>eventIndex.get(name).includes(word)))
  }
  function eventsForMovement(movement){
    return movement ? facets.events.filter(name=>hints(name)[0]===movement) : facets.events
  }
  const presets=[
    ["all","全部曲目",()=>true],
    ["event","活动曲",t=>t.cats.includes(categories[0])],
    ["ep","角色 EP",t=>t.cats.includes(categories[1])],
    ["rogue","集成战略",t=>t.cats.includes(categories[2])],
    ["home","首页音乐",t=>t.cats.includes(categories[3])],
    ["boss","BOSS 战",t=>t.facets.place.includes("BOSS 战")],
    ["ending","集成战略结局战",t=>t.facets.ending.length>0],
    ["cross","跨分类曲目",t=>t.cats.length>1],
    ["ost","游戏原声",t=>t.facets.release.includes("游戏原声")],
    ["anime","动画音乐",t=>t.cats.includes("动画音乐") || t.facets.release.some(r=>r.startsWith("动画"))],
    ...categories.slice(4).filter(c=>c!=="动画音乐").map(c=>["cat-"+c,c,t=>t.cats.includes(c)]),
    ["instrumental","纯伴奏",t=>t.facets.version.includes("伴奏")]
  ]
  const eligible=(id,mode)=>Object.hasOwn(songs,id) && !!(endpoint || songs[id].media.length) && (mode==="title" || !!songs[id].fields)
  function matches(mode,spec={}) {
    const preset=presets.find(([k])=>k===spec.preset) || presets[0]
    const words=tokens(spec.query||"")
    const filters=Object.keys(labels).filter(k=>spec[k])
    const cats=spec.categories||[]
    const base=spec.include ? unique(spec.include) : ids
    return base.filter(id=>{
      if(!eligible(id,mode))return false
      const item=catalog[id]
      return preset[2](item) && (!cats.length || cats.some(c=>item.cats.includes(c)))
        && filters.every(k=>item.facets[k].includes(spec[k]))
        && words.every(w=>item.search.includes(w))
    })
  }
  const filter=(mode,spec={})=>{
    const omitted=new Set(spec.exclude)
    return matches(mode,spec).filter(id=>!omitted.has(id))
  }
  const capacity=list=>new Set(list.map(id=>songs[id].root)).size
  const describe=spec=>spec.include ? "导入题库" : Object.keys(spec).some(k=>k!=="preset" && !!spec[k]?.length)
    ? "自定义题库" : presets.find(([k])=>k===spec.preset)?.[1]||presets[0][1]
  function pack(mode,list) {
    return JSON.stringify({format:"SirenGuesser",version:1,mode,tracks:unique(list)},null,2)
  }
  function unpack(text) {
    let doc
    try {doc=JSON.parse(text.replace(/^\uFEFF/,""))}catch{throw Error("无法读取 JSON，请使用从游戏导出的题库。")}
    if(doc?.format!=="SirenGuesser"||doc.version!==1||typeof doc.mode!=="string"||!Object.hasOwn(modes,doc.mode)||
        !Array.isArray(doc.tracks)||doc.tracks.length>10000||!doc.tracks.length||
        !doc.tracks.every(id=>typeof id==="string" && /^[0-9]{6}$/.test(id))) {
      throw Error("题库格式无效，请选择 SirenGuesser 导出的 JSON 文件。")
    }
    const kept=unique(doc.tracks).filter(id=>eligible(id,doc.mode))
    if(!kept.length)throw Error("这个题库没有当前可播放的曲目，请检查曲库版本和音源。")
    return {mode:doc.mode,spec:{include:kept},skipped:doc.tracks.length-kept.length}
  }
  function csv(list) {
    const quote=value=>{
      const str=String(value??"")
      return '"' + (/^\s*[=+\-@＝＋－＠\t\r\n]/.test(str)?"'":"")+str.replaceAll('"','""')+'"'
    }
    const rows=[["CID","歌名","专辑","艺术家","分类","活动","MV 角色或组合","播放位置","集成战略主题","结局","首页场景","关卡","版本","发行类型","发行日期","制作与演出","标签","乐章",...additional,"官网"]]
    for(const id of list){
      const s=songs[id], {cats,facets:f}=catalog[id]
      rows.push([id,s.name,s.album,f.artists,cats,f.events,f.cast,f.place,f.theme,f.ending,f.home,s.stages,f.version,f.release,s.date,f.credits,f.tags,f.movements,...additional.map(k=>f[k]),
        "https://monster-siren.hypergryph.com/music/"+id])
    }
    return "\uFEFF"+rows.map(row=>row.map(v=>quote(Array.isArray(v)?v.join("、"):v)).join(",")).join("\r\n")+"\r\n"
  }
  return {modes,labels,facets,options,ids,songs,categories,catalog,groups,presets,eligible,
          filter,matches,capacity,describe,pack,unpack,csv,norm,eventFields,searchOptions,eventsForMovement}
}
if(typeof module!=="undefined")module.exports=createLibrary
