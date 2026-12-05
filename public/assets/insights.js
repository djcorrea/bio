// Métricas internas sem cookies, fingerprint, IP, identidade ou serviços externos.
// O ID existe somente na memória desta abertura da página.
const visit=crypto.randomUUID();
const ua=navigator.userAgent;
const browser=/Instagram/i.test(ua)?'instagram':/FBAN|FBAV/i.test(ua)?'facebook':/TikTok|Musical_ly|BytedanceWebview/i.test(ua)?'tiktok':'browser';
let active=0,since=document.visibilityState==='visible'?performance.now():null,maxScroll=0;
function seconds(){return Math.round((active+(since===null?0:performance.now()-since))/1000)}
export function insight(event){
 if(navigator.webdriver===true||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1')return;
 const body=JSON.stringify({visit,event,seconds:seconds(),scroll:maxScroll,device:innerWidth<769?'mobile':'desktop',browser});
 try{if(navigator.sendBeacon){navigator.sendBeacon('/api/bio/event',new Blob([body],{type:'application/json'}));return}void fetch('/api/bio/event',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,credentials:'omit'}).catch(()=>{})}catch{}
}
insight('page_view');const marks=new Set();
window.addEventListener('scroll',()=>{const height=document.documentElement.scrollHeight-innerHeight;maxScroll=Math.max(maxScroll,height>0?Math.min(100,Math.round(scrollY/height*100)):0);for(const mark of [25,50,75,100])if(maxScroll>=mark&&!marks.has(mark)){marks.add(mark);insight('scroll_'+mark)}},{passive:true});
setInterval(()=>{if(document.visibilityState==='visible')insight('engaged')},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){if(since!==null)active+=performance.now()-since;since=null;insight('leave')}else since=performance.now()});
window.addEventListener('pagehide',()=>insight('leave'));
