import {db} from './firebase.js';
import {doc,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {normalize} from './control-model.js';
import {parseRelease,releaseUrl,platformAvailable,pageBlocked,summarizeStats,fetchJson,size,number} from './release-model.js?v=661-recovery';
const notice=document.getElementById('publicNotice');
const main=document.querySelector('main');
const page=location.pathname.split('/').pop()||'index.html';
const all=s=>Array.from(document.querySelectorAll(s));
const navLinks=all('a[href]').map(el=>{
 const href=el.getAttribute('href');
 const p=/^android\.html(?:[?#]|$)/i.test(href)?'android':/^pc\.html(?:[?#]|$)/i.test(href)?'pc':/^ios\.html(?:[?#]|$)/i.test(href)?'ios':/^online\.html(?:[?#]|$)/i.test(href)?'multiplayer':null;
 return {el,href,p};
}).filter(x=>x.p);
const downloads=all('[data-release-platform]');
const releaseLinks=all('[data-release-link]');
let config=null,release=null,stats=null,webVersion=null,controlMessage='Verificando disponibilidade dos serviços…',releaseMessage='Consultando a versão oficial…',statsMessage='Consultando estatísticas…',busy=false;
function put(selector,value){for(const el of all(selector))el.textContent=value;}
function setLink(el,href,reason='Temporariamente indisponível'){
 if(href){el.setAttribute('href',href);el.removeAttribute('aria-disabled');delete el.dataset.controlDisabled;el.removeAttribute('title');el.removeAttribute('tabindex');}
 else {el.removeAttribute('href');el.setAttribute('aria-disabled','true');el.dataset.controlDisabled='1';el.title=reason;el.tabIndex=-1;}
}
function availability(p){
 if(!config)return 'Verificando disponibilidade';
 if(!platformAvailable(config,p))return 'Temporariamente indisponível';
 if(p==='ios')return 'Beta · pelo navegador';
 if(p!=='multiplayer'&&!release)return 'Aguardando versão oficial';
 return p==='multiplayer'?'Beta • rede local':'Download disponível';
}
function render(){
 const blocked=pageBlocked(config,page);
 if(main&&page!=='report.html')main.hidden=blocked;
 const lines=[];
 if(!config)lines.push(controlMessage);
 else {
  if(blocked)lines.push('Manutenção: '+config.maintenanceMessage);
  if(config.announcement&&!((release?.build||0)>=42&&config.announcement.includes('6.6.0')&&config.announcement.includes('6.6.1')&&/instalador não funciona|correção importante para Android/i.test(config.announcement)))lines.push(config.announcement);

 }
 const messages=lines.map(line=>{const p=document.createElement('p');p.textContent=line;return p;});
 if(config?.changelog&&!blocked&&(!release||config.version===release.version)&&config.changelog!==release?.changelog&&(page==='index.html'||page==='android.html')){const details=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');summary.textContent='Novidades e comunicados';p.textContent=config.changelog;details.append(summary,p);messages.push(details);}
 if(blocked&&page!=='report.html'){
  const heading=document.createElement('h2');heading.textContent=config?'Serviço em manutenção':'Verificando serviços';
  messages.unshift(heading);
  notice.setAttribute('data-service-blocked','1');
 }else notice.removeAttribute('data-service-blocked');
 notice.replaceChildren(...messages);
 notice.hidden=!messages.length;
 for(const {el,href,p} of navLinks)setLink(el,platformAvailable(config,p)?href:null,availability(p));
 for(const el of downloads){
  const p=el.dataset.releasePlatform;
  const a=release?.[p];
  const label=el.dataset.releaseAction||(p==='android'?'Baixar APK Android':'Baixar ZIP para PC');
  const min=Number(el.dataset.minBuild||0);
  const allowed=!!a&&release.build>=min&&platformAvailable(config,p);
  el.textContent=a&&release.build>=min?label+' · '+release.version+' · '+size(a.bytes):label;
  setLink(el,allowed?a.url:null,a&&release.build<min?'Aguardando versão corrigida':availability(p));
 }
 for(const el of releaseLinks)setLink(el,release&&platformAvailable(config,'android')&&platformAvailable(config,'pc')?releaseUrl(release):null);
 if(page==='ios.html'){
  const ready=webVersion&&release&&webVersion.schema===1&&webVersion.build===release.build&&webVersion.version===release.version;
  const can=!!ready&&platformAvailable(config,'ios');
  for(const el of all('[data-web-launch]'))setLink(el,can?'play/index.html':null,'Aguardando publicação do jogo web');
  put('[data-web-status]',can?'Jogo web disponível · '+webVersion.version:ready?'Serviço em manutenção.':'O jogo web ainda aguarda publicação da versão oficial. Verifique novamente em instantes.');
 }
 for(const p of ['android','pc','multiplayer','ios']){
  put('[data-platform-status="'+p+'"]',availability(p));
  put('[data-release-size="'+p+'"]',release?.[p]?size(release[p].bytes):'—');
 }
 put('[data-release-version]',release?.version||'—');
 put('[data-release-build]',release?number(release.build):'—');
 put('[data-release-mode]',release?(release.mandatory?'Atualização obrigatória':'Atualização disponível'):'Aguardando publicação');
 put('[data-release-notes]',release?.changelog||releaseMessage);
 put('[data-release-status]',release?releaseMessage:'Versão oficial indisponível até a consulta ser concluída.');
 for(const el of all('[data-release-title]'))if(release)document.title=el.dataset.releaseTitle+' | Heavy Land '+release.version;
 if(stats){
  const count=stats.reduce((sum,r)=>sum+r.total,0);
  put('[data-release-total]',number(count));
  const active=release&&stats.find(r=>r.tag===release.tag);
  put('[data-current-downloads]',active?number(active.total):'Aguardando sincronização');
  const rows=all('[data-release-history]');
  for(const body of rows){
   const nodes=stats.map(r=>{
    const tr=document.createElement('tr');
    const d=new Date(r.date);
    for(const v of [r.tag,Number.isNaN(d.valueOf())?'—':d.toLocaleDateString('pt-BR',{timeZone:'America/Recife'}),number(r.android),number(r.pc),number(r.total)]){
     const td=document.createElement('td');td.textContent=v;tr.append(td);
    }
    return tr;
   });
   if(!nodes.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='Nenhuma publicação encontrada.';tr.append(td);nodes.push(tr);}
   body.replaceChildren(...nodes);
  }
 }
 put('[data-stats-status]',statsMessage+(stats&&release&&!stats.some(r=>r.tag===release.tag)?' A versão atual ainda aguarda sincronização.':''));
}
async function refresh(){
 if(busy||page==='report.html')return;
 busy=true;
 await Promise.all([
  (async()=>{try{const next=parseRelease(await fetchJson('updates/release.json'));if(release&&(next.build<release.build||(next.build===release.build&&JSON.stringify(next)!==JSON.stringify(release))))throw Error('Manifesto divergente');release=next;releaseMessage='Manifesto oficial · consultado às '+new Date().toLocaleTimeString('pt-BR');}catch(_){release=null;releaseMessage='Não foi possível confirmar a versão oficial. Tente novamente.';}render();})(),
  (async()=>{if(page!=='ios.html')return;try{const r=await fetch('play/version.json',{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(10000):undefined});if(!r.ok)throw Error();const v=await r.json();if(v?.schema!==1||!Number.isSafeInteger(v.build)||typeof v.version!=='string')throw Error();webVersion=v}catch{webVersion=null}render()})(),
  (async()=>{try{stats=summarizeStats(await fetchJson('stats.json'));statsMessage='Contadores registrados pelo GitHub Releases; não representam pessoas únicas.';}catch(_){statsMessage=stats?'Consulta indisponível. Últimos dados mantidos.':'Contadores temporariamente indisponíveis.';}render();})()
 ]);
 busy=false;
}
if(page==='ios.html'){
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const d=document.getElementById('webDevice');if(d)d.textContent=ios?'iPhone/iPad detectado. Abra no Safari e gire a tela na horizontal.':'Você também pode jogar em um navegador compatível no computador ou Android.';
}
render();
const valid=data=>data&&['siteMaintenance','androidMaintenance','pcMaintenance','multiplayerMaintenance','androidEnabled','pcEnabled'].every(k=>typeof data[k]==='boolean');
onSnapshot(doc(db,'publicConfig','live'),{includeMetadataChanges:true},snap=>{
 const data=snap.data();
 if(!snap.exists()||snap.metadata.fromCache||!valid(data)){
  config=null;controlMessage='Não foi possível confirmar a disponibilidade dos serviços. Tente novamente em instantes.';
 }else{config=normalize(data);}
 render();
},()=>{config=null;controlMessage='Status dos serviços temporariamente indisponível. Downloads bloqueados até a confirmação.';render();});
for(const el of all('[data-refresh-release]'))el.addEventListener('click',refresh);
window.addEventListener('offline',()=>{config=null;controlMessage='Sem conexão. Downloads indisponíveis até reconectar.';render();});
window.addEventListener('online',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
setInterval(()=>{if(!document.hidden)refresh();},60000);
refresh();
