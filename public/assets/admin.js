import {analyticsPeriods} from './analytics-periods.js?v=short-periods-1';
const $=id=>document.getElementById(id),labels={page_view:'Página aberta',engaged:'Navegação ativa',scroll_25:'Rolagem 25%',scroll_50:'Rolagem 50%',scroll_75:'Rolagem 75%',scroll_100:'Final da página',cta_click:'Clique no Canto Exclusivo',telegram_click:'Clique no Telegram',handoff_attempt:'Tentativa de abrir destino',ios_help:'Instrução do iPhone exibida',copy_link:'Clique em copiar link',leave:'Página oculta / saída'};
let shown=false,loadVersion=0,statsController;
const periods=analyticsPeriods.map(period=>{const option=document.createElement('option');option.value=String(period.value);option.textContent=period.label;return option});
$('period').replaceChildren(...periods);$('period').value='7';
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n}
async function api(path,body,signal){const r=await fetch('/api/bio/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store',signal});const data=await r.json();if(!r.ok){if(r.status===401){shown=false;$('login').hidden=false;$('dashboard').hidden=true;$('logout').hidden=true}throw Error(data.error||'Falha ao carregar.')}return data}
function bar(parent,label,count,total){const wrap=node('div',undefined,'bar-row'),top=node('div',undefined,'bar-label');top.append(node('span',label),node('strong',count));const rail=node('div',undefined,'bar'),fill=node('span');fill.style.width=(total?Math.min(100,count/total*100):0)+'%';rail.append(fill);wrap.append(top,rail);parent.append(wrap)}
function render(data){const map=Object.fromEntries(data.stages.map(e=>[e.event,e.total]));const visits=Number(data.summary.visits)||0,clicks=map.cta_click||0;
 $('metrics').replaceChildren();for(const [label,value,note] of [['Visitas',visits,'Aberturas anônimas da página'],['Cliques no CTA',clicks,'Visitas com pelo menos um clique'],['Taxa de clique',(visits?clicks/visits*100:0).toFixed(1)+'%','Cliques ÷ visitas'],['Tempo ativo médio',Math.round(data.summary.averageSeconds||0)+'s','Com base nos eventos recebidos']]){const card=node('article',undefined,'metric');card.append(node('span',label),node('strong',value),node('span',note));$('metrics').append(card)}
 $('funnel').replaceChildren();for(const event of ['page_view','engaged','scroll_25','scroll_50','scroll_75','scroll_100','cta_click','telegram_click','handoff_attempt','ios_help','copy_link'])bar($('funnel'),labels[event],map[event]||0,visits);
 $('daily').replaceChildren();if(!data.daily.length)$('daily').append(node('p','Ainda não há visitas no período.'));for(const day of data.daily)bar($('daily'),day.day.split('-').reverse().join('/'),day.visits,Math.max(...data.daily.map(d=>d.visits)));
 $('devices').replaceChildren();for(const item of data.devices)bar($('devices'),item.device==='mobile'?'Celular':item.device==='desktop'?'Computador':'Outro',item.total,visits);
 $('recent').replaceChildren();for(const row of data.recent){const tr=node('tr');for(const text of [row.id,new Date(row.started).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),row.device,row.browser,labels[row.lastEvent]||row.lastEvent,row.scroll+'%',row.activeSeconds+'s'])tr.append(node('td',text));$('recent').append(tr)}
 $('updated').textContent='Atualizado às '+new Date().toLocaleTimeString('pt-BR');$('login').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;shown=true;
}
async function load(){
 const version=++loadVersion;statsController?.abort();const controller=new AbortController();statsController=controller;
 try{const data=await api('stats?days='+$('period').value,undefined,controller.signal);if(version!==loadVersion)return;render(data);$('status').textContent=''}
 catch(e){if(version===loadVersion&&e.name!=='AbortError')$('status').textContent=e.message}
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{await api('login',{password:$('password').value});$('password').value='';await load()}catch(e){$('status').textContent=e.message}finally{button.disabled=false}});
$('logout').addEventListener('click',async()=>{try{await api('logout',{});loadVersion++;statsController?.abort();shown=false;$('login').hidden=false;$('dashboard').hidden=true;$('logout').hidden=true}catch(e){$('status').textContent=e.message}});
$('period').addEventListener('change',load);$('refresh').addEventListener('click',load);setInterval(()=>{if(shown&&document.visibilityState==='visible')void load()},30000);void load();
