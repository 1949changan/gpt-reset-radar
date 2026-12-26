const $=id=>document.getElementById(id)
const paths={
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
const scope=$('scope')
let rings='<g fill="none" stroke="#729df6" stroke-opacity=".54"><path d="M-150 0H150M0-150V150M-101-101L101 101M-101 101L101-101" stroke-dasharray="3 4"/>'
for(let r of [31,64,97,131,146]) rings+='<circle r="'+r+'"/>'
for(let i=0;i<120;i++)rings+='<path transform="rotate('+i*3+')" d="M0 -140v'+(i%5?3:7)+'"/>'
rings+='</g>'
for(let [x,y,r] of [[0,0,7],[58,-72,5],[-55,-32,4],[78,33,4],[-26,86,3]]){
 rings+='<g transform="translate('+x+' '+y+')" fill="#2868ff"><circle r="'+3*r+'" opacity=".13"/><circle r="'+1.9*r+'" opacity=".22"/><circle r="'+r+'" stroke="white" stroke-width="1.6"/></g>'
}
scope.innerHTML=rings
const {rows,stats:s,sources,updated}=window.snapshot
const day=86400000
const local=t=>new Date(+new Date(t)+8*3600000).toISOString()
const date=t=>local(t).slice(0,10)
const stamp=t=>date(t).slice(5).replace('-','/')+' '+local(t).slice(11,16)
const latest=rows.find(r=>r.done||r.plan)
const active=latest?.plan && Date.parse(updated)-Date.parse(latest.time)<day
const stale=Date.now()-Date.parse(updated)>6*3600000
const partial=Object.values(sources).includes(false)
$('updated').textContent=(stale?'数据可能过期 · ':partial?'部分来源异常 · ':'更新于 ')+stamp(updated)+' 北京时间'
$('updated').parentNode.classList.toggle('warn',stale||partial)
$('refresh').onclick=()=>location.reload()
const ratio=(a,b)=>Math.round(100*a/b)
const enough=active?s.plans>=5:s.days>=14
$('rate').innerHTML=enough?(active?ratio(s.hits,s.plans):ratio(s.activeDays,s.days))+'<small>%</small>':'—'
$('badge').textContent=!enough?'样本不足':active?'有预告':'日常基准'
$('basis').textContent=active?'历史 '+s.plans+' 条预告中，'+s.hits+' 条在 24 小时内有完成记录':'过去 '+s.days+' 天中，'+s.activeDays+' 天有完成记录'
const titles={
 '2136595292728484104':'圣诞首轮重置已基本完成，第二轮预计 12 月 27 日 08:00 前生效',
 '2136547424890200433':'圣诞首轮重置预计 12 月 26 日 05:00 前生效',
 '2134413765903069224':'Codex 额度已恢复至 100%',
 '2134162240869916889':'新一轮额度重置预计 12 月 20 日 08:00 前生效',
 '2131602423676641488':'GPT-6.3 Astra 发布，额度重置已生效'
}
const id=r=>r?.url.split('/').pop()
$('summary').textContent=active?(id(latest)==='2136595292728484104'?'第二轮重置预计 12 月 27 日 08:00 前生效':'近期有重置预告'):'暂无新的重置预告'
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
 '存档存在漏报和延迟。统计不含重置券，不推测故障或节日的影响，也无法保证个人账号到账。'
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
