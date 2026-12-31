// Live public release counts; never embed secrets or administrator credentials.
const API='https://api.github.com/repos/Lipefxp11/heavy-land/releases?per_page=100';
const MIN_GAP=15000;
let lastAttempt=-Infinity,blockedUntil=0,lastResult=null;
const valid=rows=>Array.isArray(rows)&&rows.every(r=>r&&typeof r.tag_name==='string'&&Array.isArray(r.assets)&&r.assets.every(a=>a&&typeof a.name==='string'&&Number.isSafeInteger(a.download_count)&&a.download_count>=0));
export async function readReleaseStats(fallback,{request=(...args)=>globalThis.fetch(...args),now=Date.now(),timeout=7000}={}){
 if(lastResult&&now-lastResult.checkedAt<MIN_GAP)return {...lastResult,source:'recent'};
 if(now>=blockedUntil&&now-lastAttempt>=MIN_GAP){
  lastAttempt=now;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await request(API,{cache:'no-cache',signal:controller.signal,headers:{Accept:'application/vnd.github+json'}});
   if(response.status===403||response.status===429){
    const reset=Number(response.headers.get('x-ratelimit-reset'))*1000;
    const retry=Number(response.headers.get('retry-after'))*1000;
    blockedUntil=Math.max(now+120000,Number.isFinite(reset)?reset:0,Number.isFinite(retry)?now+retry:0);
   }
   if(!response.ok)throw Error('HTTP '+response.status);
   const rows=await response.json();
   if(!valid(rows)||rows.length>=100||/rel="next"/.test(response.headers.get('link')||''))throw Error('Resposta parcial ou inválida');
   lastResult={releases:rows,source:'live',checkedAt:now};
   return lastResult;
  }catch(_){/* fallback preserves the complete, server-generated snapshot */}
  finally{clearTimeout(timer)}
 }
 const rows=await fallback();
 if(!valid(rows))throw Error('Estatísticas inválidas');
 return {releases:rows,source:'snapshot',checkedAt:now};
}
