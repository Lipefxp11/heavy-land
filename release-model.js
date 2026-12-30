const origin='https://github.com/Lipefxp11/heavy-land/releases/';
export const rawRoot='https://raw.githubusercontent.com/Lipefxp11/heavy-land/main/';
export function parseRelease(obj){
 if(!obj||obj.schema!==1||typeof obj.version!=='string'||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(obj.version)||obj.tag!=='v'+obj.version||
 !Number.isSafeInteger(obj.build)||obj.build<1||obj.build>2147483647||typeof obj.mandatory!=='boolean'||
 typeof obj.changelog!=='string'||obj.changelog.length>3000)throw Error('Manifesto de versão inválido');
 for(const [key,filename] of [['android','HEAVYLAND.apk'],['pc','HEAVYLAND-PC.zip'],...(obj.web?[['web','HEAVYLAND-WEB.zip']]:[])]){
  const a=obj[key];
  if(!a||a.url!==origin+'download/'+obj.tag+'/'+filename||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>2147483647||!/^[a-f0-9]{64}$/.test(a.sha256))throw Error('Pacote de atualização inválido');
 }
 return obj;
}
export function releaseUrl(r){return origin+'tag/'+r.tag;}
export const number=n=>n.toLocaleString('pt-BR');
export const size=bytes=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(bytes/1000000)+' MB';
export function platformAvailable(c,p){
 if(!c||c.siteMaintenance)return false;
 if(p==='android')return c.androidEnabled&&!c.androidMaintenance;
 if(p==='pc')return c.pcEnabled&&!c.pcMaintenance;
 if(p==='ios')return !c.pcMaintenance;
 if(p==='multiplayer')return !c.multiplayerMaintenance;
 return false;
}
export function pageBlocked(c,page){
 if(!c||c.siteMaintenance)return true;
 return (page==='android.html'&&c.androidMaintenance)||(['pc.html','ios.html'].includes(page)&&c.pcMaintenance)||(page==='online.html'&&c.multiplayerMaintenance);
}
export function summarizeStats(items){
 if(!Array.isArray(items))throw Error('Estatísticas inválidas');
 const count=value=>Number.isSafeInteger(value)&&value>=0?value:0;
 return items.filter(r=>r&&r.draft===false&&typeof r.tag_name==='string'&&/^v?\d+(\.\d+){1,3}(?:[-.][a-zA-Z0-9.-]+)?$/.test(r.tag_name)).map(r=>{
  let android=0,pc=0;
  for(const a of Array.isArray(r.assets)?r.assets:[]){
   if(typeof a?.name!=='string')continue;
   const n=a.name.toLowerCase();
   if(n.endsWith('.apk'))android+=count(a.download_count);
   else if(n.endsWith('.zip')&&/(?:^|[-_.])pc(?:[-_.]|$)/.test(n))pc+=count(a.download_count);
  }
  return {tag:r.tag_name,date:typeof r.published_at==='string'?r.published_at:'',android,pc,total:android+pc};
 }).sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
}
export async function fetchJson(path){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),15000);
 try{const response=await fetch(rawRoot+path+'?t='+Date.now(),{cache:'no-store',signal:abort.signal});
 if(!response.ok)throw Error('HTTP '+response.status);
 return await response.json();}finally{clearTimeout(timer);}
}
