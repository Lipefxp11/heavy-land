import {auth,db} from './firebase.js';
import {onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {doc,setDoc,addDoc,collection,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const $=id=>document.getElementById(id);const msg=t=>$('status').textContent=t;
async function run(fn,success){try{await fn();msg(success);}catch(e){msg('Não foi possível concluir: '+(e.code||'erro de conexão'));}}
$('account').onsubmit=e=>{e.preventDefault();run(()=>signInWithEmailAndPassword(auth,$('email').value,$('password').value),'Conectado.');};
$('register').onclick=()=>{if($('account').reportValidity())run(()=>createUserWithEmailAndPassword(auth,$('email').value,$('password').value),'Conta criada.');};
$('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,u=>{$('account').hidden=!!u;$('private').hidden=!u;$('password').value='';});
$('profile').onsubmit=e=>{e.preventDefault();if(!auth.currentUser)return;const nickname=$('nickname').value.trim();if(!nickname)return;run(()=>setDoc(doc(db,'players',auth.currentUser.uid),{nickname}),'Nickname salvo.');};
$('report').onsubmit=e=>{e.preventDefault();if(!auth.currentUser||!$('consent').checked)return;const message=$('message').value.trim();if(!message)return;run(async()=>{await addDoc(collection(db,'reports'),{uid:auth.currentUser.uid,message,type:$('type').value,createdAt:serverTimestamp()});$('report').reset();},'Reporte enviado.');};
