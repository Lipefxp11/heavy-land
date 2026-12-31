import {auth,db} from './firebase.js';
import {doc,getDocFromServer,setDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {keys,normalize} from './control-model.js';
const $=id=>document.getElementById(id), ref=doc(db,'publicConfig','live');
let epoch=0,ready=false,release=null;
function compare(){
 const ok=ready&&!!release&&!!auth.currentUser;
 $('useRelease').disabled=!ok;
 const status=$('releaseDiff');
 if(!ok){status.textContent='';return;}
 const synced=$('version').value===release.version&&$('mandatory').checked===release.mandatory&&$('changelog').value.trim()===release.changelog.trim();
 status.textContent=synced?'Formulário alinhado à versão oficial.':'Comunicado diferente da versão '+release.version+'.';
}
export function offerRelease(r){release=r;compare();}
$('controlForm').addEventListener('input',compare);
$('useRelease').addEventListener('click',()=>{
 if(!ready||!release||!auth.currentUser)return;
 if(release.changelog.length>2000||release.version.length>32){
  $('controlStatus').textContent='Os dados excedem o espaço do comunicado. Resuma as novidades manualmente.';return;
 }
 if(!confirm('Substituir versão, novidades e obrigatoriedade no formulário pela versão '+release.version+'?'))return;
 $('version').value=release.version;
 $('mandatory').checked=release.mandatory;
 $('changelog').value=release.changelog;
 compare();
 $('controlStatus').textContent='Confira os dados e salve para publicar o comunicado. As configurações de manutenção foram preservadas.';
});
const recoveryButton=$('fillRecoveryNotice');
recoveryButton?.addEventListener('click',()=>{
 if(!ready||!auth.currentUser)return;
 $('announcement').value="HEAVY LAND: correção importante para Android. Se você usa a versão 6.6.0 e o instalador não funciona, baixe a versão oficial 6.6.1 ou superior em https://lipefxp11.github.io/heavy-land/android.html e instale por cima. Não desinstale nem limpe os dados do jogo.";
 $('announcement').focus();
 $('controlStatus').textContent='Aviso preparado. Confira e salve as configurações para publicar. Em seguida, execute Avisos Firebase.';
});
export function clearControl(){epoch++;ready=false;offerRelease(null);$('saveControl').disabled=true;if(recoveryButton)recoveryButton.disabled=true;$('controlForm').reset();$('controlStatus').textContent='Aguardando autorização.';}
export async function loadControl(){const g=++epoch;ready=false;compare();$('saveControl').disabled=true;if(recoveryButton)recoveryButton.disabled=true;try{const snap=await getDocFromServer(ref);if(g!==epoch)return;const data=normalize(snap.data());for(const k of keys){const el=$(k);if(el.type==='checkbox')el.checked=data[k];else el.value=data[k];}ready=true;compare();$('saveControl').disabled=false;if(recoveryButton)recoveryButton.disabled=false;$('controlStatus').textContent=snap.exists()?'Configuração carregada.':'Configuração inicial. Salve para publicar.';}catch(e){if(g===epoch)$('controlStatus').textContent='Não foi possível carregar: '+(e.code||'erro');}}
$('controlForm').addEventListener('submit',async e=>{e.preventDefault();if(!ready||!auth.currentUser)return;if(!confirm('Publicar estas configurações para todos os visitantes?'))return;const g=epoch;const data=Object.fromEntries(keys.map(k=>{const el=$(k);return [k,el.type==='checkbox'?el.checked:el.value.trim()]}));$('saveControl').disabled=true;try{await setDoc(ref,data);if(g===epoch)$('controlStatus').textContent='Configuração publicada.';}catch(e){if(g===epoch)$('controlStatus').textContent='Falha ao salvar: '+(e.code||'erro')+'. Confira as regras do Firestore.';}finally{if(g===epoch)$('saveControl').disabled=false;}});
