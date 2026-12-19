import {analyticsPeriod} from '../public/assets/analytics-periods.js';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {scryptSync,randomBytes,createHmac,timingSafeEqual,createHash} from 'node:crypto';
const events=new Set(['page_view','engaged','scroll_25','scroll_50','scroll_75','scroll_100','cta_click','telegram_click','handoff_attempt','ios_help','copy_link','leave']);
export function passwordHash(password,salt=randomBytes(16).toString('hex')){return salt+':'+scryptSync(password,salt,32).toString('hex')}
export function createInsights({file=process.env.BIO_DB_PATH||'./data/insights.sqlite',password=process.env.ADMIN_PASSWORD_HASH||'',secret=process.env.ADMIN_SESSION_SECRET||randomBytes(32).toString('hex')}={}){
 mkdirSync(dirname(file),{recursive:true});const db=new DatabaseSync(file);db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY,started INTEGER,last_at INTEGER,device TEXT,browser TEXT,last_event TEXT,scroll INTEGER DEFAULT 0,active_seconds INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS events(visit TEXT,event TEXT,at INTEGER,PRIMARY KEY(visit,event));
 CREATE INDEX IF NOT EXISTS visits_started ON visits(started);`);
 const limits=new Map();
 function limited(key,max,window){const now=Date.now();let item=limits.get(key);if(!item||item.end<now){item={count:0,end:now+window};limits.set(key,item)}if(limits.size>10000)for(const [k,v] of limits)if(v.end<now)limits.delete(k);return ++item.count>max}
 function sign(value){return createHmac('sha256',secret).update(value).digest('hex')}
 function equals(a,b){return a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))}
 function authenticated(req){const cookie=String(req.headers.cookie||'').match(/(?:^|;\s*)bio_admin=([^;]+)/)?.[1]||'';const [exp,nonce,sig]=cookie.split('.');const value=exp+'.'+nonce;return /^\d+$/.test(exp||'')&&Number(exp)>Date.now()&&!!nonce&&!!sig&&equals(sign(value),sig)}
 function json(res,status,data,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data))}
 async function body(req){let data='';for await(const c of req){data+=c;if(data.length>2048)throw Error('Too large')}return JSON.parse(data||'{}')}
 function sameOrigin(req){try{const origin=req.headers.origin;return !!origin&&new URL(origin).host===req.headers.host}catch{return false}}
 let cleanup=0;
 return {close:()=>db.close(),async handle(req,res,path){
  if(!path.startsWith('/api/bio/'))return false;
  try{
   const ip=createHash('sha256').update(String(req.headers['x-real-ip']||req.socket.remoteAddress||'')).digest('hex');
   if(req.method==='POST'&&!sameOrigin(req)){json(res,403,{error:'Origem inválida.'});return true}
   if(path==='/api/bio/login'&&req.method==='POST'){
    if(limited('login:'+ip,8,900000)){json(res,429,{error:'Muitas tentativas. Aguarde 15 minutos.'});return true}
    const input=await body(req);const [salt,expected]=password.split(':');const supplied=typeof input.password==='string'?input.password:'';
    if(!salt||!expected||supplied.length>128||!equals(scryptSync(supplied,salt,32).toString('hex'),expected)){json(res,401,{error:'Senha incorreta.'});return true}
    const value=(Date.now()+8*3600000)+'.'+randomBytes(24).toString('hex');
    json(res,200,{ok:true},{'Set-Cookie':`bio_admin=${value}.${sign(value)}; HttpOnly; SameSite=Strict; Path=/api/bio; Max-Age=28800${req.headers['x-forwarded-proto']==='https'?'; Secure':''}`});return true;
   }
   if(path==='/api/bio/logout'&&req.method==='POST'){json(res,200,{ok:true},{'Set-Cookie':'bio_admin=; HttpOnly; SameSite=Strict; Path=/api/bio; Max-Age=0'});return true}
   if(path==='/api/bio/stats'&&req.method==='GET'){
    if(!authenticated(req)){json(res,401,{error:'Entre para visualizar.'});return true}
    const url=new URL(req.url,'http://localhost');const days=analyticsPeriod(Number(url.searchParams.get('days')??7));
    const now=Date.now(),until=now+1,since=now-days*86400000;
    const summary=db.prepare(`SELECT COUNT(*) visits,COALESCE(AVG(active_seconds),0) averageSeconds,SUM(CASE WHEN last_at>? THEN 1 ELSE 0 END) active FROM visits WHERE started>=? AND started<?`).get(now-90000,since,until);
    const stages=db.prepare(`SELECT e.event,COUNT(*) total FROM events e JOIN visits v ON v.id=e.visit WHERE v.started>=? AND v.started<? AND e.at<? GROUP BY e.event`).all(since,until,until);
    const daily=db.prepare(`SELECT date(started/1000,'unixepoch','-3 hours') day,COUNT(*) visits FROM visits WHERE started>=? AND started<? GROUP BY day ORDER BY day`).all(since,until);
    const recent=db.prepare(`SELECT substr(id,1,8) id,started,last_at lastAt,device,browser,last_event lastEvent,scroll,active_seconds activeSeconds FROM visits WHERE started>=? AND started<? ORDER BY last_at DESC LIMIT 100`).all(since,until);
    const devices=db.prepare('SELECT device,COUNT(*) total FROM visits WHERE started>=? AND started<? GROUP BY device').all(since,until);
    json(res,200,{summary,stages,daily,recent,devices,days,since,until,retentionDays:90});return true;
   }
   if(path==='/api/bio/event'&&req.method==='POST'){
    if(limited('event:'+ip,300,60000)){json(res,429,{error:'Aguarde.'});return true}
    const x=await body(req);if(!/^[a-f0-9-]{36}$/.test(x.visit||'')||!events.has(x.event)){json(res,400,{error:'Evento inválido.'});return true}
    if(/bot|crawler|spider|headless|puppeteer|playwright/i.test(String(req.headers['user-agent']||''))){json(res,202,{ok:true});return true}
    const now=Date.now(),seconds=Number.isFinite(x.seconds)?Math.max(0,Math.min(86400,Math.round(x.seconds))):0;
    const scroll=Number.isFinite(x.scroll)?Math.max(0,Math.min(100,Math.round(x.scroll))):0;
    const device=['mobile','desktop'].includes(x.device)?x.device:'outro',browser=['instagram','facebook','tiktok','browser'].includes(x.browser)?x.browser:'browser';
    if(!db.prepare('SELECT 1 FROM visits WHERE id=?').get(x.visit)&&!['page_view','cta_click','telegram_click'].includes(x.event)){json(res,202,{ok:true});return true}
    db.prepare(`INSERT INTO visits(id,started,last_at,device,browser,last_event,scroll,active_seconds) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_at=excluded.last_at,last_event=excluded.last_event,scroll=MAX(visits.scroll,excluded.scroll),active_seconds=MAX(visits.active_seconds,excluded.active_seconds)`).run(x.visit,now,now,device,browser,x.event,scroll,seconds);
    db.prepare('INSERT OR IGNORE INTO events(visit,event,at) VALUES(?,?,?)').run(x.visit,x.event,now);
    if(now-cleanup>3600000){db.prepare('DELETE FROM events WHERE at<?').run(now-90*86400000);db.prepare('DELETE FROM visits WHERE started<?').run(now-90*86400000);cleanup=now}
    json(res,200,{ok:true});return true;
   }
   json(res,404,{error:'Rota não encontrada.'});return true;
  }catch{json(res,400,{error:'Não foi possível processar a solicitação.'});return true}
 }};
}
