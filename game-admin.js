import {db} from './firebase.js';
import {collection,query,where,orderBy,limit,startAfter,getDocs,getCountFromServer,Timestamp,doc,updateDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const $=id=>document.getElementById(id), coll=collection(db,'gameProfiles');
const valid=s=>typeof s==='string'&&/^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.\-]{2,26}$/.test(s);
let generation=0, authorized=false, cursor=null, busy=false, timer;
const clear=()=>{for(const id of ['gameOnline','gameProfilesCount'])$(id).textContent='—';$('gameRows').replaceChildren();$('gameStatus').textContent='Aguardando autorização.';$('gameMore').disabled=true};
export function clearGameAdmin(){generation++;authorized=false;busy=false;cursor=null;clearTimeout(timer);clear()}
const current=g=>authorized&&g===generation;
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
  try{await updateDoc(doc(db,'gameProfiles',item.id),{managedAlias:alias});if(current(g)){d.managedAlias=alias;label.textContent=alias||'—';$('gameStatus').textContent='Apelido conectado atualizado. O login local não foi alterado.'}}
  catch{if(current(g))$('gameStatus').textContent='Não foi possível alterar o perfil. Confira as regras administrativas.'}
  finally{edit.disabled=false}
 };
 actions.append(edit);return tr;
}
async function counts(g){
 try{
  const [online,total]=await Promise.all([getCountFromServer(query(coll,where('lastPlayed','>=',Timestamp.fromMillis(Date.now()-120000)))),getCountFromServer(coll)]);
  if(current(g)){$('gameOnline').textContent=online.data().count.toLocaleString('pt-BR');$('gameProfilesCount').textContent=total.data().count.toLocaleString('pt-BR')}
 }catch{if(current(g)){ $('gameOnline').textContent=$('gameProfilesCount').textContent='—';$('gameStatus').textContent='Presença ainda indisponível. Confira Anonymous Auth e as regras gameProfiles.'}}
}
export async function refreshGameAdmin(more=false){
 if(!authorized||busy||more&&!cursor)return;
 const g=generation;busy=true;$('gameMore').disabled=true;$('gameReload').disabled=true;
 try{
  if(!more){cursor=null;$('gameRows').replaceChildren()}
  const list=query(coll,orderBy('linkedAt','desc'),...(more?[startAfter(cursor)]:[]),limit(50));
  const snap=await getDocs(list);
  if(!current(g))return;
  for(const item of snap.docs)$('gameRows').append(render(item,g));
  cursor=snap.size===50?snap.docs[snap.docs.length-1]:null;
  $('gameMore').disabled=!cursor;
  $('gameStatus').textContent=$('gameRows').children.length+' perfis exibidos. Consulta às '+new Date().toLocaleTimeString('pt-BR')+'.';
  if(!more)await counts(g);
 }catch{if(current(g)){$('gameStatus').textContent='Perfis conectados indisponíveis. Publique as regras gameProfiles no Firestore.';$('gameOnline').textContent=$('gameProfilesCount').textContent='—'}}
 finally{if(current(g)){busy=false;$('gameReload').disabled=false}}
}
export function loadGameAdmin(){
 clearGameAdmin();authorized=true;refreshGameAdmin();
 const poll=()=>{if(!authorized)return;if(!document.hidden)counts(generation);timer=setTimeout(poll,30000)};timer=setTimeout(poll,30000);
}
$('gameReload').addEventListener('click',()=>refreshGameAdmin());
$('gameMore').addEventListener('click',()=>refreshGameAdmin(true));
