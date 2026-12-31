
'use strict';

import {loadGameAdmin,clearGameAdmin,refreshGameAdmin} from './game-admin.js?v=6731';
import { loadControl, clearControl, offerRelease } from "./control-admin.js?v=680";
import { auth, db } from './firebase.js';
import {parseRelease,releaseUrl,fetchJson,size} from './release-model.js?v=6321';
import {readReleaseStats} from './stats-live.js?v=6721';

import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

import {
    collection,
    getDocs,
    query,
    limit,
    deleteDoc,
    doc
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';


const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('pt-BR');

let busy = false;
let last = null;
let generation = 0;
let authorized = false;
let signingIn = false;
let officialRelease = null;
let releaseGeneration = -1;
let lastForegroundRefresh = 0;

function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value;
}

function firebaseError(error) {

    const code = error.code || 'unknown';

    const messages = {
        'auth/invalid-api-key':
            'API Key do Firebase incorreta.',

        'auth/api-key-not-valid':
            'API Key inválida.',

        'auth/invalid-credential':
            'E-mail ou senha incorretos.',

        'auth/wrong-password':
            'Senha incorreta.',

        'auth/user-not-found':
            'Conta não encontrada.',

        'auth/invalid-email':
            'E-mail inválido.',

        'auth/user-disabled':
            'Conta desativada.',

        'auth/operation-not-allowed':
            'Login por e-mail não habilitado.',

        'auth/network-request-failed':
            'Falha na conexão com o Firebase.',

        'auth/too-many-requests':
            'Muitas tentativas. Aguarde e tente novamente.',

        'auth/unauthorized-domain':
            'Domínio não autorizado no Firebase.',

        'permission-denied':
            'Conta sem autorização administrativa.',

        'unavailable':
            'Firebase temporariamente indisponível.'
    };

    return (messages[code] ||
        'Não foi possível concluir a operação.')
        + ' [' + code + ']';
}

function summarize(releases) {

    return releases
        .filter(r => !r.draft)
        .map(r => {

            let android = 0;
            let pc = 0;

            for (const a of r.assets || []) {

                const n = a.name.toLowerCase();
                const count = Number(a.download_count) || 0;

                if (n.endsWith('.apk')) {

                    android += count;

                } else if (
                    /(?:^|[-_.])pc(?:[-_.]|$)/.test(n)
                    && n.endsWith('.zip')
                ) {

                    pc += count;

                }
            }

            return {
                tag: r.tag_name,
                android,
                pc
            };
        });
}

async function refreshRelease(g){
    if(releaseGeneration===g)return;
    releaseGeneration=g;
    try {
        const r=parseRelease(await fetchJson('updates/release.json'));
        if(g!==generation||!authorized)return;
        officialRelease=r;
        offerRelease(r);
        setText('liveVersion',r.version);
        setText('liveBuild','Build '+r.build);
        setText('liveApkSize',size(r.android.bytes));
        setText('livePcSize',size(r.pc.bytes));
        setText('liveMode',r.mandatory?'Obrigatória':'Opcional');
        setText('liveNotes',r.changelog);
        const link=$('liveReleaseLink');
        link.href=releaseUrl(r);
        link.hidden=false;
        setText('liveReleaseStatus','Manifesto oficial confirmado • '+new Date().toLocaleString('pt-BR'));
    } catch (_) {
        if(g!==generation||!authorized)return;
        officialRelease=null;
        offerRelease(null);
        for(const id of ['liveVersion','liveApkSize','livePcSize','liveMode'])setText(id,'—');
        setText('liveBuild','');setText('liveNotes','');
        $('liveReleaseLink').hidden=true;
        $('liveReleaseLink').removeAttribute('href');
        setText('liveReleaseStatus','Não foi possível confirmar o manifesto oficial.');
    } finally { if(releaseGeneration===g)releaseGeneration=-1; }
}

async function refresh() {

    if (busy || !authorized) return;

    busy = true;

    const g = generation;
    lastForegroundRefresh=Date.now();
    refreshRelease(g);

    $('refresh').disabled = true;

    setText('status', 'Consultando GitHub...');

    try {

        const result=await readReleaseStats(()=>fetchJson('stats.json'));
        const releases=result.releases;

        if (g !== generation || !authorized) return;

        const rows = summarize(releases);

        const a = rows.reduce(
            (s, r) => s + r.android, 0
        );

        const p = rows.reduce(
            (s, r) => s + r.pc, 0
        );

        const t = a + p;

        setText('total', fmt(t));
        setText('android', fmt(a));
        setText('pc', fmt(p));
        setText('versions', fmt(rows.length));

        const ap = t ? a / t * 100 : 0;
        const pp = t ? p / t * 100 : 0;

        $('androidbar').style.width = ap + '%';
        $('pcbar').style.width = pp + '%';

        setText('apct', ap.toFixed(1) + '%');
        setText('ppct', pp.toFixed(1) + '%');

        $('bar').setAttribute(
            'aria-label',
            `Android ${ap.toFixed(1)}%, PC ${pp.toFixed(1)}%`
        );

        $('rows').replaceChildren();

        for (const r of rows) {

            const tr = document.createElement('tr');

            for (const v of [
                r.tag,
                fmt(r.android),
                fmt(r.pc),
                fmt(r.android + r.pc)
            ]) {

                const td = document.createElement('td');

                td.textContent = v;
                tr.append(td);
            }

            $('rows').append(tr);
        }

        if (!rows.length) {

            const tr = document.createElement('tr');
            const td = document.createElement('td');

            td.colSpan = 4;
            td.textContent = 'Nenhuma versão publicada.';

            tr.append(td);
            $('rows').append(tr);
        }

        if(g!==generation||!authorized)return;
        last = new Date(result.checkedAt).toLocaleString('pt-BR');
        const source = result.source==='live'?'GitHub Releases · consulta direta':result.source==='recent'?'GitHub Releases · consulta recente':'Cópia automática do GitHub · os números podem estar atrasados';
        setText('status',source+' · Consultado em '+last);

    } catch (e) {

        if (g === generation && authorized) {

            setText(
                'status',
                'Falha ao consultar GitHub. ' +
                (last ? 'Última consulta: ' + last : '')
            );
        }

    } finally {

        busy = false;
        $('refresh').disabled = false;

    }
}

async function privateData(g) {

    if (!authorized || g !== generation) return;

    const collections = [
        ['players', 'playersList', 'playersStatus'],
        ['reports', 'reportsList', 'reportsStatus']
    ];

    for (const [name, list, status] of collections) {

        if (!authorized || g !== generation) return;

        const container = $(list);

        if (!container) continue;

        try {

            const snap = await getDocs(
                query(collection(db, name), limit(100))
            );

            if (g !== generation || !authorized) return;

            container.replaceChildren();

            setText(
                status,
                snap.size + ' registros exibidos (limite 100).'
            );

            if (snap.empty) {

                container.textContent =
                    'Nenhum registro encontrado.';

                continue;
            }

            for (const item of snap.docs) {

                const d = item.data();

                const el = document.createElement(
                    name === 'players' ? 'li' : 'article'
                );

                el.textContent = name === 'players'
                    ? (d.nickname || 'Sem nickname')
                    : (d.type || 'Reporte') + ': ' + (d.message || '');

                if (name === 'reports') {

                    const b = document.createElement('button');

                    b.textContent = 'Excluir reporte';

                    b.onclick = async () => {

                        if (!authorized || g !== generation) return;

                        if (!confirm('Excluir este reporte?')) return;

                        b.disabled = true;

                        try {

                            await deleteDoc(
                                doc(db, 'reports', item.id)
                            );

                            if (g === generation && authorized) {
                                await privateData(g);
                            }

                        } catch (e) {

                            if (g === generation && authorized) {
                                setText(status, firebaseError(e));
                            }

                        } finally {

                            b.disabled = false;

                        }
                    };

                    el.append(b);
                }

                container.append(el);
            }

        } catch (e) {

            if (g === generation && authorized) {

                container.replaceChildren();
                setText(status, firebaseError(e));

            }
        }
    }
}

$('loginForm').onsubmit = async e => {

    e.preventDefault();

    if (signingIn) return;

    const email = $('email').value.trim();
    const password = $('password').value;

    const button = $('loginForm')
        .querySelector('button[type="submit"], button');

    if (!email || !password) {

        setText(
            'loginStatus',
            'Preencha o e-mail e a senha.'
        );

        return;
    }

    signingIn = true;

    if (button) button.disabled = true;

    setText('loginStatus', 'Conectando ao Firebase...');

    try {

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

    } catch (e) {

        setText('loginStatus', firebaseError(e));

    } finally {

        $('password').value = '';
        signingIn = false;

        if (button) button.disabled = false;

    }
};

$('logout').onclick = async () => {

    try {

        await signOut(auth);

    } catch (e) {

        setText('status', firebaseError(e));

    }
};

onAuthStateChanged(auth, async user => {

    const g = ++generation;

    authorized = false;
    officialRelease = null;
    clearControl();
    clearGameAdmin();

    $('adminPanel').hidden = true;
    $('loginScreen').hidden = false;

    $('playersList')?.replaceChildren();
    $('reportsList')?.replaceChildren();

    setText('playersStatus', '');
    setText('reportsStatus', '');

    if (!user) return;

    setText(
        'loginStatus',
        'Verificando permissões administrativas...'
    );

    try {

        await getDocs(
            query(collection(db, 'reports'), limit(1))
        );

        if (g !== generation) return;

        authorized = true;

        $('loginScreen').hidden = true;
        $('adminPanel').hidden = false;

        setText('loginStatus', '');
        setText('adminEmail', user.email || '');

        refresh();
        privateData(g);
        loadControl();
        loadGameAdmin();

    } catch (e) {

        if (g !== generation) return;

        authorized = false;

        const message = firebaseError(e);

        try {

            await signOut(auth);

        } catch (_) {

            // O painel permanece bloqueado.

        }

        setText('loginStatus', message);

    }
});

$('refresh').addEventListener('click', () => {

    if (!authorized) return;

    refresh();
    privateData(generation);
    refreshGameAdmin();

});

setInterval(() => {

    if (!document.hidden && authorized) {

        refresh();

    }

}, 120000);
document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&authorized&&Date.now()-lastForegroundRefresh>=15000){
        refresh(); refreshGameAdmin();
    }
});

