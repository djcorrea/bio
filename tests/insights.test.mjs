import test from 'node:test';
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
 assert.equal((await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie+'tampered'}})).status,401);
 await close();await start();assert.equal((await (await fetch(base+'/api/bio/stats',{headers:{Cookie:cookie}})).json()).summary.visits,1);
 const logout=await post('logout',{});assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'));
 }finally{await close();rmSync(directory,{recursive:true,force:true})}
});
