const $=id=>document.getElementById(id)
const paths={
 heart:'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',
 database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 git:'M9 21v-4c-5 2-5-2-7-2m13 6v-4c0-1-.3-1.5-1-2 3-.3 6-1 6-6 0-1-.3-2-1-3 .3-1 .3-2 0-3-1 0-2 0-4 1a13 13 0 0 0-6 0C7 3 6 3 5 3c-.3 1-.3 2 0 3-2 2-2 8 5 9-.7.5-1 1-1 2',
 refresh:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',
 info:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M12 11v6m0-10v.4',
 radio:'M12 14a2 2 0 1 0 0-4 2 2 0 1 0 0 4M7.7 7.7a6 6 0 0 0 0 8.6m8.6 0a6 6 0 0 0 0-8.6M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14',
 x:'M3 3h5l13 18h-5zM3 21l7.5-8.5M14 10l6-7',
 arrow:'M5 19 19 5M6 5h13v13'
}
function icon(key,size=18){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
if (!window.snapshot) {
 $('updated').textContent='数据加载失败，请刷新重试'
 $('updated').parentNode.classList.add('warn')
 $('refresh').onclick=()=>location.reload()
} else {
const {rows,stats:s,sources,updated}=window.snapshot
const day=86400000
const local=t=>new Date(+new Date(t)+8*3600000).toISOString()
const date=t=>local(t).slice(0,10)
const stamp=t=>date(t).slice(5).replace('-','/')+' '+local(t).slice(11,16)
const latest=rows.find(r=>r.done||r.plan)
const active=window.snapshot.activePlan ?? (latest?.plan && Date.parse(updated)-Date.parse(latest.time)<day)
const stale=Date.now()-Date.parse(updated)>6*3600000
const partial=Object.values(sources).includes(false)
$('updated').textContent=(stale?'数据可能过期 · ':partial?'部分来源异常 · ':'更新于 ')+stamp(updated)+' 北京时间'
$('updated').parentNode.classList.toggle('warn',stale||partial)
$('refresh').onclick=()=>location.reload()
const ratio=(a,b)=>Math.round(100*a/b)
const enough=active?s.plans>=5:s.days>=14
const probability=window.snapshot.probability ?? (active?ratio(s.hits,s.plans):ratio(s.activeDays,s.days))
$('rate').innerHTML=enough?probability+'<small>%</small>':'—'
$('badge').textContent=!enough?'样本不足':active?'有预告':'日常基准'
$('basis').textContent=active?s.plans+' 条预告中，'+s.hits+' 条在 24 小时内有完成记录':'过去 '+s.days+' 天中，'+s.activeDays+' 天有完成记录'
const titles={
 '2136595292728484104':'圣诞首轮重置已基本完成，第二轮预计 12 月 27 日 08:00 前生效',
 '2136547424890200433':'圣诞首轮重置预计 12 月 26 日 05:00 前生效',
 '2134413765903069224':'Codex 额度已恢复至 100%',
 '2134162240869916889':'新一轮额度重置预计 12 月 20 日 08:00 前生效',
 '2131602423676641488':'GPT-6.3 Astra 发布，额度重置已生效'
}
const id=r=>r?.url.split('/').pop()
$('summary').textContent=window.snapshot.forecastTitle || (active?'近期有重置预告':'暂无新的重置预告')
$('detail').textContent=active?'预告时间 '+stamp(latest.time)+'  ·  '+latest.source.split('转引 ').pop():'仅供参考，实际到账请查看个人用量页'
function modal(title,lines){
 const box=$('modal')
 box.replaceChildren()
 add(box,'h2',title)
 for(let line of lines)add(box,'p',line)
 document.querySelector('dialog').showModal()
}
function add(parent,tag,text,cls){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 if(cls)el.className=cls
 parent.append(el)
 return el
}
$('why').onclick=()=>modal('如何估算重置概率',[
 '按最近一次采集时的情报判断。若最新重置消息含预告且发布未满 24 小时，显示历史预告后 24 小时内出现完成记录的比例。',
 '历史样本来自 Retro AI Tracker 的 Codex 存档。已满 24 小时的 '+s.plans+' 条预告里，'+s.hits+' 条随后出现完成记录。按发帖时间配对，同一完成记录可能对应多条预告。',
 '没有新预告时，显示最近 '+s.days+' 个完整北京时间自然日中有完成记录的天数比例（'+s.activeDays+' 天）。两种口径分别至少需要 5 条预告或 14 天样本。',
 '首页概率达到 70% 时，即使没有预告也会提醒。明确预告不受门槛限制，同一轮自动提醒一次。',
 '存档存在漏报和延迟。统计不含重置券，故障、节日和发布的历史比例单独列出，不与预告概率相加，也无法保证个人账号到账。'
])
$('sources').onclick=()=>modal('数据源',Object.entries(sources).map(([name,status])=>name+'　·　'+(status===null?'未配置':status?'采集成功':'采集失败')).concat('转引内容来自第三方存档，点开原帖可核对。日历按发帖时间归档。'))
let month=date(updated).slice(0,7),selected='',filter='all',limit=6
function shift(n){
 const d=new Date(month+'-01T00:00Z')
 d.setUTCMonth(d.getUTCMonth()+n)
 return d.toISOString().slice(0,7)
}
function calendar(){
 const [y,m]=month.split('-').map(Number)
 $('month').textContent=y+' 年 '+m+' 月'
 $('next').disabled=month>=date(updated).slice(0,7)
 $('prev').disabled=month<=date(rows.at(-1)?.time||updated).slice(0,7)
 const grid=$('days')
 grid.replaceChildren()
 for(let w of '一二三四五六日')add(grid,'span',w)
 for(let n=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;n;n--)add(grid,'span')
 for(let n=1;n<=new Date(Date.UTC(y,m,0)).getUTCDate();n++){
  const key=month+'-'+String(n).padStart(2,'0')
  const events=rows.filter(r=>date(r.time)===key)
  const btn=add(grid,'button',n,key===selected?'selected':key===date(updated)?'today':'')
  btn.disabled=!events.length
  btn.title=key+' · '+events.length+' 条情报'
  const dots=add(btn,'div')
  if(events.some(r=>r.plan))add(dots,'em')
  if(events.some(r=>r.done))add(dots,'em','','done')
  btn.onclick=()=>{selected=selected===key?'':key;filter='all';render()}
 }
}
function feed(){
 const items=rows.filter(r=>(!selected||date(r.time)===selected)&&(filter==='all'||r[filter]))
 $('count').textContent=items.length
 $('clear').hidden=!selected
 $('clear').textContent=selected+'  × 清除日期'
 document.querySelectorAll('[data-filter]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.filter===filter))
 const box=$('posts')
 box.replaceChildren()
 if(!items.length)add(box,'p','没有匹配的情报，请选择其他日期或查看全部。')
 for(const r of items.slice(0,limit)){
  const post=add(box,'article','','post')
  const x=r.url.startsWith('https://x.com/')
  add(post,'i').innerHTML=icon(x?'x':'radio',20)
  const content=add(post,'div')
  const meta=add(content,'div','','meta')
  add(meta,'b',r.source.split('转引 ').pop().replace('X ',''))
  if(r.archive)add(meta,'span','Retro AI Tracker 转引')
  if(r.plan)add(meta,'mark','重置预告')
  if(r.done)add(meta,'mark','已重置','done')
  if(!r.done&&!r.plan)add(meta,'mark','线索')
  add(meta,'time',stamp(r.time))
  add(content,'h3',titles[id(r)]||(r.done?'Codex 额度重置完成记录':r.plan?'新一轮额度重置预告':'额度重置相关消息'))
  add(content,'p',r.quote)
  const a=add(post,'a','原文')
  a.setAttribute('aria-label','查看原文 '+stamp(r.time))
  a.innerHTML+=icon('arrow',16)
  a.href=r.url;a.target='_blank';a.rel='noopener noreferrer'
 }
 $('more').hidden=limit>=items.length
}
function render(){limit=6;calendar();feed()}
$('prev').onclick=()=>{month=shift(-1);selected='';render()}
$('next').onclick=()=>{month=shift(1);selected='';render()}
$('clear').onclick=()=>{selected='';render()}
$('more').onclick=()=>{limit+=6;feed()}
document.querySelectorAll('[data-filter]').forEach(btn=>btn.onclick=()=>{filter=btn.dataset.filter;limit=6;feed()})
render()

const eventData=window.snapshot.events
const categories=[
 ['outages','服务故障','OpenAI 状态页列出的性能下降、部分中断和全面中断，覆盖全部服务。按事件 ID 去重，从首次异常开始计算。'],
 ['holidays','重大节日','按美国太平洋时间当日零点起算。包括元旦、美国独立日、美国劳动节、万圣节、美国感恩节和圣诞节。'],
 ['releases','重大版本发布','按 OpenAI 新闻发布时刻起算。匹配标题以 Introducing GPT 加数字版本开头的发布公告，以及 GPT 新一代模型的首发公告。包括细分型号。']
]
$('method').onclick=()=>modal('统计口径',[
 '仅统计重置存档覆盖范围内、已经过满 24 小时的事件。每个事件发生后至第 24 小时结束前（含终点），出现至少一条 Codex 重置完成记录就计一次。未满 24 小时的事件暂不计入。',
 ...categories.map(([,name,description])=>name+' · '+description),
 '各来源的历史长度不同。重置存档可能遗漏或延迟，同一条完成消息可能对应多个事件。少于 10 个样本时标注小样本。'
])
function showEvents(group,name,description){
 modal(name+' · 24 小时记录',[description,'以下为北京时间。只显示每个事件后的首条完成记录。'])
 const box=$('modal')
 const list=add(box,'div','','event-list')
 for(const item of group.items){
  const entry=add(list,'div')
  const title=add(entry,item.url?'a':'b',item.name+(item.url?' ↗':''))
  if(item.url){title.href=item.url;title.target='_blank';title.rel='noopener noreferrer'}
  const line=add(entry,'div')
  add(line,'time',date(item.time).slice(0,4)+'/'+stamp(item.time))
  if(item.reset){
   const link=add(line,'a','重置 '+stamp(item.reset)+' ↗')
   link.href=item.link;link.target='_blank';link.rel='noopener noreferrer'
  }else add(line,'span',item.pending?'观察中':'未见完成记录')
 }
 if(!group.items.length)add(list,'p','当前存档范围内没有对应事件。')
 document.querySelector('dialog').scrollTop=0
}
for(const [key,name,description] of categories){
 const group=eventData?.[key]
 const btn=add($('groups'),'button')
 const top=add(btn,'div','','row')
 add(top,'b',name)
 const value=group?.total?Number((group.hits/group.total*100).toFixed(1)):null
 add(top,'b',value===null?'—':value+'%','percent')
 const track=add(btn,'div','','track')
 add(track,'div').style.width=(value||0)+'%'
 const foot=add(btn,'div','','row')
 if(!group){add(foot,'span','数据暂不可用');btn.disabled=true;continue}
 const pending=group.items.length-group.total
 add(foot,'span',group.total?group.hits+' / '+group.total+' 次'+(group.total<10?' · 小样本':''):'暂无完整样本')
 add(foot,'span','查看明细 ›','view')
 if(pending)add(btn,'span',pending+' 起事件仍在观察中')
 btn.onclick=()=>showEvents(group,name,description)
}
}
if(window.snapshot) renderResetHistory(window.snapshot)

function renderResetHistory({rows,updated}){
 const dayMs=86400000
 const dayOf=t=>Math.floor((Date.parse(t)+8*3600000)/dayMs)
 const archive=rows.filter(row=>row.archive)
 const dates=new Set(archive.filter(row=>row.done).map(row=>dayOf(row.time)))
 const end=dayOf(updated)
 const start=Math.max(end-89,Math.min(...archive.map(row=>dayOf(row.time)))+6)
 if(end<=start)return
 const label=d=>new Date(d*dayMs).toISOString().slice(5,10).replace('-','/')
 const series=Array.from({length:end-start+1},(_,i)=>{
   let count=0
   for(let j=0;j<7;j++)if(dates.has(start+i-j))count++
   return count
 })
 const max=Math.max(2,...series)
 const x=i=>20+296*i/(series.length-1)
 const y=v=>119-105*v/max
 const points=series.map((v,i)=>x(i)+','+y(v)).join(' ')
 const chart=$('history')
 chart.innerHTML='<defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#2ee6ff" stop-opacity=".48"/><stop offset="1" stop-color="#298cff" stop-opacity=".03"/></linearGradient></defs>'
 for(let i=0;i<=max;i++){
  chart.innerHTML+='<path d="M20 '+y(i)+'H316" stroke="#39617a" stroke-opacity=".65" stroke-dasharray="3 4"/><text x="1" y="'+(y(i)+4)+'" font-size="11" fill="#9dafc7">'+i+'</text>'
 }
 chart.innerHTML+='<polygon points="20,119 '+points+' 316,119" fill="url(#wash)"/>'+
  '<polyline points="'+points+'" stroke="#55e6ff" stroke-width="2" fill="none" stroke-linejoin="round"/>'+
  '<g id="focusDay"><line y1="6" y2="120" stroke="#97eaff" stroke-dasharray="3 3"/><circle r="8" fill="#52e5ff44"/><circle r="3.5" fill="#c6ffff" stroke="#15dcff"/></g>'
 const slider=$('cursor')
 slider.max=series.length-1
 slider.value=slider.max
 slider.oninput=()=>{
  const i=Number(slider.value)
  const focus=$('focusDay')
  focus.setAttribute('transform','translate('+x(i)+' 0)')
  focus.querySelectorAll('circle').forEach(c=>c.setAttribute('cy',y(series[i])))
  const value=label(start+i)+' · 近 7 天有 '+series[i]+' 天重置'
  $('readout').textContent=value
  slider.setAttribute('aria-valuetext',value)
 }
 slider.oninput()
 for(const d of [start,Math.floor((start+end)/2),end]){
  const span=document.createElement('span')
  span.textContent=label(d)
  $('dates').append(span)
 }
 chart.closest('.trend').hidden=false
}
