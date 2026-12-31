import {db} from './firebase.js';
import {collection,query,where,orderBy,limit,startAfter,getDocs,getCountFromServer,Timestamp,doc,updateDoc,getDoc,setDoc,deleteDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const $=id=>document.getElementById(id), coll=collection(db,'gameProfiles'), activity=collection(db,'gamePresence');
const valid=s=>typeof s==='string'&&/^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.\-]{2,26}$/.test(s);
let generation=0, authorized=false, cursor=null, busy=false, timer, allLoading=false;
const clear=()=>{allLoading=false;if($('gameSearch'))$('gameSearch').value='';if($('gameAll'))$('gameAll').disabled=true;for(const id of ['gameOnline','gameProfilesCount'])$(id).textContent='—';$('gameRows').replaceChildren();$('gameStatus').textContent='Aguardando autorização.';$('activityStatus').textContent='Aguardando autorização.';$('gameMore').disabled=true};
export function clearGameAdmin(){generation++;authorized=false;busy=false;cursor=null;clearTimeout(timer);clear()}
const current=g=>authorized&&g===generation;
const filterRows=()=>{
 const value=($('gameSearch')?.value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 let count=0;
 for(const tr of $('gameRows').children){
  const searchable=Array.from(tr.cells).slice(0,6).map(td=>td.textContent).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  tr.hidden=!!value&&!searchable.includes(value);if(!tr.hidden)count++;
 }
 if($('gameFiltered'))$('gameFiltered').textContent=count+' de '+$('gameRows').children.length+' perfis carregados visíveis.';
};
const allButton=()=>{if($('gameAll')){$('gameAll').textContent=allLoading?'Parar carregamento':'Carregar todos';$('gameAll').disabled=!authorized||!allLoading&&(busy||!cursor)}};

const platforms={android:'Android',ios:'iOS / navegador',web:'Navegador',pc:'PC'};
const cell=(row,value)=>{const td=document.createElement('td');td.textContent=value;row.append(td);return td};
function render(item,g){
 const d=item.data(),tr=document.createElement('tr'),stamp=d.lastPlayed?.toMillis?.()||0;
 const active=stamp>=Date.now()-120000;
 cell(tr,valid(d.alias)?d.alias:'Apelido inválido');
 const label=cell(tr,valid(d.managedAlias)?d.managedAlias:'—');
 cell(tr,platforms[d.platform]||'—');cell(tr,/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(d.version)?d.version:'—');cell(tr,active?'Ativo':stamp?'Inativo':'Sem sessão');
 cell(tr,stamp?new Date(stamp).toLocaleString('pt-BR'):'—');
 const actions=cell(tr,''),edit=document.createElement('button');edit.type='button';edit.textContent='Editar apelido conectado';
 edit.onclick=async()=>{
  if(!current(g))return;
  const answer=prompt('Novo apelido conectado (vazio restaura o apelido informado). Não use nome civil.',valid(d.managedAlias)?d.managedAlias:d.alias||'');
  if(answer===null)return;
  const alias=answer.normalize('NFC').trim().replace(/\s+/g,' ');
  if(alias&&!valid(alias)){ $('gameStatus').textContent='Apelido inválido (2 a 26 caracteres).';return; }
  edit.disabled=true;
  try{await updateDoc(doc(db,'gameProfiles',item.id),{managedAlias:alias});if(current(g)){d.managedAlias=alias;label.textContent=alias||'—';filterRows();$('gameStatus').textContent='Apelido conectado atualizado. O login local não foi alterado.'}}
  catch{if(current(g))$('gameStatus').textContent='Não foi possível alterar o perfil. Confira as regras administrativas.'}
  finally{edit.disabled=false}
 };
 actions.append(edit);
 const manage=document.createElement('button');manage.type='button';manage.textContent='Gerenciar apoio';actions.append(manage);
 manage.onclick=async()=>{
  if(!current(g))return;
  const previous=actions.querySelector('.supportAdmin');if(previous){previous.remove();return}
  const panel=document.createElement('div');panel.className='supportAdmin';
  const code=document.createElement('p');code.textContent='Código do perfil: '+item.id;code.style.overflowWrap='anywhere';
  const select=document.createElement('select');select.setAttribute('aria-label','Reconhecimento de apoio');
  for(const [value,label] of [['','Sem reconhecimento'],['supporter','Apoiador'],['veteran','Apoiador veterano'],['founder','Fundador']]){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option)}
  const save=document.createElement('button');save.type='button';save.textContent='Salvar reconhecimento';save.disabled=true;
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Verificando…';
  panel.append(code,select,save,status);actions.append(panel);
  const ref=doc(db,'supporters',item.id);
  try{const currentSupport=await getDoc(ref);if(!current(g)||!panel.isConnected)return;select.value=currentSupport.exists()?currentSupport.data().level||'':'';status.textContent='Selecione o nível honorário.';save.disabled=false}
  catch{status.textContent='Acesso indisponível. Publique as regras da coleção supporters.';return}
  save.onclick=async()=>{
   if(!current(g)||!confirm('Confirme o reconhecimento do perfil. Não são armazenados nome civil, valor ou comprovante.'))return;
   save.disabled=true;
   try{if(select.value)await setDoc(ref,{level:select.value,grantedAt:serverTimestamp()});else await deleteDoc(ref);
    if(current(g))status.textContent='Reconhecimento atualizado. O jogo sincroniza na próxima consulta.';
   }catch{if(current(g))status.textContent='Não foi possível salvar. Confira as regras.'}
   finally{save.disabled=false}
  }
 };
 return tr;
}
async function counts(g){
 const [online,total]=await Promise.allSettled([getCountFromServer(query(activity,where('lastPlayed','>=',Timestamp.fromMillis(Date.now()-120000)))),getCountFromServer(coll)]);
 if(!current(g))return;
 $('gameOnline').textContent=online.status==='fulfilled'?online.value.data().count.toLocaleString('pt-BR'):'—';
 $('activityStatus').textContent=online.status==='fulfilled'?'Sessões recentes · consulta às '+new Date().toLocaleTimeString('pt-BR'):'Contador indisponível · publique as regras gamePresence.';
 $('gameProfilesCount').textContent=total.status==='fulfilled'?total.value.data().count.toLocaleString('pt-BR'):'—';
}
export async function refreshGameAdmin(more=false){
 if(!authorized||busy||more&&!cursor)return false;
 const g=generation;busy=true;$('gameMore').disabled=true;$('gameReload').disabled=true;allButton();
 try{
  if(!more){cursor=null;$('gameRows').replaceChildren()}
  const list=query(coll,orderBy('linkedAt','desc'),...(more?[startAfter(cursor)]:[]),limit(50));
  const snap=await getDocs(list);
  if(!current(g))return;
  for(const item of snap.docs)$('gameRows').append(render(item,g));
  cursor=snap.size===50?snap.docs[snap.docs.length-1]:null;filterRows();
  $('gameMore').disabled=!cursor;
  $('gameStatus').textContent=$('gameRows').children.length+' perfis exibidos. Consulta às '+new Date().toLocaleTimeString('pt-BR')+'.';
  if(!more)await counts(g);
  return true;
 }catch{if(current(g)){$('gameStatus').textContent='Perfis conectados indisponíveis. Publique as regras gameProfiles no Firestore.';$('gameProfilesCount').textContent='—';if(!more)await counts(g)}return false}
 finally{if(current(g)){busy=false;$('gameReload').disabled=allLoading;$('gameMore').disabled=allLoading||!cursor;allButton()}}
}
export function loadGameAdmin(){
 clearGameAdmin();authorized=true;refreshGameAdmin();
 const poll=()=>{if(!authorized)return;if(!document.hidden)counts(generation);timer=setTimeout(poll,30000)};timer=setTimeout(poll,30000);
}
$('gameReload').addEventListener('click',()=>refreshGameAdmin());
$('gameMore').addEventListener('click',()=>refreshGameAdmin(true));
$('gameSearch')?.addEventListener('input',filterRows);
$('gameAll')?.addEventListener('click',async()=>{
 if(allLoading){allLoading=false;allButton();return}
 if(!authorized||busy||!cursor)return;
 const g=generation;allLoading=true;allButton();
 try{
  while(current(g)&&allLoading&&cursor){
   if(!(await refreshGameAdmin(true)))break;
   // Yield to the browser between paginated reads; allow the admin to stop.
   await new Promise(resolve=>setTimeout(resolve,120));
  }
 }finally{if(current(g)){allLoading=false;$('gameReload').disabled=false;$('gameMore').disabled=!cursor;allButton();filterRows()}}
});

