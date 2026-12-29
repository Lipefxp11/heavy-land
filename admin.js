'use strict';

const api = 'https://raw.githubusercontent.com/Lipefxp11/heavy-land/main/stats.json';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('pt-BR');

let busy = false;
let last = null;

function summarize(releases) {
    return releases.filter(r => !r.draft).map(r => {
        let android = 0;
        let pc = 0;

        for (const a of r.assets || []) {
            const name = a.name.toLowerCase();
            const count = Number(a.download_count) || 0;

            if (name.endsWith('.apk')) {
                android += count;
            } else if (
                /(?:^|[-_.])pc(?:[-_.]|$)/.test(name) &&
                name.endsWith('.zip')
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

async function refresh() {
    if (busy) return;

    busy = true;
    $('refresh').disabled = true;
    $('status').textContent = 'Atualizando estatísticas...';

    try {
        const response = await fetch(
            api + '?t=' + Date.now(),
            { cache: 'no-store' }
        );

        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }

        const releases = await response.json();

        if (!Array.isArray(releases)) {
            throw new Error('Dados inválidos');
        }

        const rows = summarize(releases);

        const android = rows.reduce(
            (sum, r) => sum + r.android, 0
        );

        const pc = rows.reduce(
            (sum, r) => sum + r.pc, 0
        );

        const total = android + pc;

        $('total').textContent = fmt(total);
        $('android').textContent = fmt(android);
        $('pc').textContent = fmt(pc);
        $('versions').textContent = fmt(rows.length);

        const ap = total ? android / total * 100 : 0;
        const pp = total ? pc / total * 100 : 0;

        $('androidbar').style.width = ap + '%';
        $('pcbar').style.width = pp + '%';

        $('apct').textContent = ap.toFixed(1) + '%';
        $('ppct').textContent = pp.toFixed(1) + '%';

        $('bar').setAttribute(
            'aria-label',
            `Android ${ap.toFixed(1)}%, PC ${pp.toFixed(1)}%`
        );

        $('rows').replaceChildren();

        for (const r of rows) {
            const tr = document.createElement('tr');

            const values = [
                r.tag,
                fmt(r.android),
                fmt(r.pc),
                fmt(r.android + r.pc)
            ];

            for (const value of values) {
                const td = document.createElement('td');
                td.textContent = value;
                tr.appendChild(td);
            }

            $('rows').appendChild(tr);
        }

        if (!rows.length) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');

            td.colSpan = 4;
            td.textContent = 'Nenhuma versão publicada.';

            tr.appendChild(td);
            $('rows').appendChild(tr);
        }

        last = new Date().toLocaleString('pt-BR');

        $('status').textContent =
            'Conectado • GitHub Actions | Consulta: ' + last;

    } catch (error) {

        $('status').textContent =
            'Falha temporária: ' + error.message +
            (last
                ? ' | Última consulta válida: ' + last
                : ' | Nenhum dado confirmado.');

        console.error('HEAVY LAND:', error);

    } finally {
        busy = false;
        $('refresh').disabled = false;
    }
}

$('refresh').addEventListener('click', refresh);

refresh();

setInterval(() => {
    if (!document.hidden) {
        refresh();
    }
}, 60000);
