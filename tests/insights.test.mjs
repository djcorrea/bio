import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {makeServer} from '../server.mjs';
import {passwordHash} from '../server/insights.mjs';
test('private dashboard auth, same-origin writes, visit deduplication and persistent storage',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'bio-stats-'));const options={file:join(directory,'stats.sqlite'),password:passwordHash('fixture-password'),secret:'fixture-secret-32-characters-long'};
 let server,base;
 async function start(){server=makeServer({insightsOptions:options});await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port}
 async function close(){await new Promise(r=>server.close(r))}
 await start();
 const post=(path,body,headers={})=>fetch(base+'/api/bio/'+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 try{
 assert.equal((await fetch(base+'/admin')).status,200);
 assert.equal((await fetch(base+'/api/bio/stats')).status,401);
 assert.equal((await post('login',{password:'wrong'})).status,401);
 assert.equal((await post('login',{password:'fixture-password'},{Origin:'https://evil.example'})).status,403);
 let r=await post('login',{password:'fixture-password'});assert.equal(r.status,200);
 let cookie=r.headers.get('set-cookie').split(';')[0];assert.ok(r.headers.get('set-cookie').includes('HttpOnly'));assert.ok(r.headers.get('set-cookie').includes('SameSite=Strict'));
 const visit=randomUUID(),input={visit,event:'page_view',device:'mobile',browser:'instagram',seconds:0,scroll:0};
 assert.equal((await post('event',input)).status,200);assert.equal((await post('event',input)).status,200);
 assert.equal((await post('event',{...input,event:'cta_click',seconds:15,scroll:75})).status,200);
 assert.equal((await post('event',{...input,event:'<script>'})).status,400);
 const stats=await (await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie}})).json();assert.equal(stats.summary.visits,1);assert.equal(stats.stages.find(e=>e.event==='page_view').total,1);assert.equal(stats.recent[0].scroll,75);assert.equal(stats.recent[0].activeSeconds,15);assert.equal(stats.recent[0].lastEvent,'cta_click');assert.equal('ip' in stats.recent[0],false);
 assert.equal((await post('event',{...input,event:'telegram_click',seconds:16,scroll:75})).status,200);
 const links=await (await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie}})).json();assert.equal(links.stages.find(e=>e.event==='cta_click').total,1);assert.equal(links.stages.find(e=>e.event==='telegram_click').total,1);
 assert.equal((await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie+'tampered'}})).status,401);
 await close();await start();assert.equal((await (await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie}})).json()).summary.visits,1);
 const logout=await post('logout',{});assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'));
 }finally{await close();rmSync(directory,{recursive:true,force:true})}
});

test('rolling periods filter all dashboard metrics and exclude future visits',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'bio-periods-')),file=join(directory,'stats.sqlite');
 const server=makeServer({insightsOptions:{file,password:passwordHash('fixture-password'),secret:'fixture-secret-32-characters-long'}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
 const login=await fetch(base+'/api/bio/login',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({password:'fixture-password'})});
 assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const db=new DatabaseSync(file),now=Date.now();
 for(const minutes of [5,15,25,45,120,210,300,2880,-5]){
  const id=randomUUID(),at=now-minutes*60000;
  db.prepare('INSERT INTO visits(id,started,last_at,device,browser,last_event) VALUES(?,?,?,?,?,?)').run(id,at,at,'mobile','safari','page_view');
  db.prepare('INSERT INTO events(visit,event,at) VALUES(?,?,?)').run(id,'page_view',at);
 }
 db.close();
 for(const [days,total] of [[10/1440,1],[20/1440,2],[30/1440,3],[3/24,5],[4/24,6],[1,7],[7,8],[30,8],[123,8]]){
  const response=await fetch(base+'/api/bio/stats?days='+days,{headers:{Cookie:cookie}});assert.equal(response.status,200);
  const stats=await response.json();assert.equal(stats.days,days===123?7:days);
  assert.equal(stats.summary.visits,total);assert.equal(stats.stages.find(s=>s.event==='page_view').total,total);
  assert.equal(stats.daily.reduce((n,d)=>n+d.visits,0),total);assert.equal(stats.devices.reduce((n,d)=>n+d.total,0),total);
  assert.equal(stats.recent.length,total);assert.ok(stats.recent.every(v=>v.started>=stats.since&&v.started<stats.until));
 }
 }finally{await new Promise(r=>server.close(r));rmSync(directory,{recursive:true,force:true})}
});

test('Telegram clicks survive reordered page-view delivery, deduplicate and respect periods',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'bio-telegram-clicks-')),file=join(directory,'stats.sqlite');
 const server=makeServer({insightsOptions:{file,password:passwordHash('fixture-password'),secret:'fixture-secret-32-characters-long'}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const post=(path,body)=>fetch(base+'/api/bio/'+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});
 try{
  const login=await post('login',{password:'fixture-password'});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
  const telegram=randomUUID(),input={visit:telegram,event:'telegram_click',device:'mobile',browser:'instagram',seconds:1,scroll:0};
  assert.equal((await post('event',input)).status,200);assert.equal((await post('event',input)).status,200);
  assert.equal((await post('event',{...input,event:'page_view'})).status,200);
  const gallery={...input,visit:randomUUID(),event:'page_view'};await post('event',gallery);await post('event',{...gallery,event:'cta_click'});
  await post('event',{...input,visit:randomUUID(),event:'engaged'});
  const stats=async days=>(await (await fetch(base+'/api/bio/stats?days='+days,{headers:{Cookie:cookie}})).json());
  let data=await stats(7);assert.equal(data.summary.visits,2);assert.equal(data.stages.find(row=>row.event==='telegram_click').total,1);assert.equal(data.stages.find(row=>row.event==='cta_click').total,1);assert.equal(data.stages.find(row=>row.event==='page_view').total,2);
  const db=new DatabaseSync(file);const old=Date.now()-2*3600000;db.prepare('UPDATE visits SET started=?,last_at=? WHERE id=?').run(old,old,telegram);db.prepare('UPDATE events SET at=? WHERE visit=?').run(old,telegram);db.close();
  data=await stats(10/1440);assert.equal(data.summary.visits,1);assert.equal(data.stages.find(row=>row.event==='telegram_click')?.total||0,0);
  data=await stats(1);assert.equal(data.stages.find(row=>row.event==='telegram_click').total,1);
 }finally{await new Promise(r=>server.close(r));rmSync(directory,{recursive:true,force:true})}
});
