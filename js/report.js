'use strict';
/* Relatório A4 para imprimir / salvar em PDF. */

const RPT = { scope: null, mode: 'month', from: null, to: null, year: null, notes: '' };

function reportView(p) {
  if (!RPT.scope) RPT.scope = p;
  RPT.from = RPT.from || UI.month; RPT.to = RPT.to || UI.month; RPT.year = RPT.year || UI.month.slice(0, 4);
  const scopes = [
    ['casa', 'Apenas Nossa Casa (conjunto)', ''],
    ['thais', p === 'thais' ? 'Apenas meu pessoal (Thaís)' : 'Apenas pessoal da Thaís', 'exige PIN'],
    ['romulo', p === 'romulo' ? 'Apenas meu pessoal (Rômulo)' : 'Apenas pessoal do Rômulo', 'exige PIN'],
    ['all', 'Relatório completo (consolidado)', 'exige os dois PINs'],
  ];
  return `<div class="grid g2">
    <div class="card stack"><h3>O que incluir</h3>
      <div class="stack">${scopes.map(([k, l, s]) => `<label class="row card ${RPT.scope === k ? 'soft' : ''}" style="padding:12px 14px;box-shadow:none;cursor:pointer"><input type="radio" name="r-scope" value="${k}" ${RPT.scope === k ? 'checked' : ''}><span class="grow">${l}</span><span class="small muted">${s}</span></label>`).join('')}</div>
      <h3 style="margin-top:20px">Período</h3>
      <div class="seg">${[['month', 'Mês'], ['range', 'Intervalo'], ['year', 'Ano']].map(([k, l]) => `<button class="${RPT.mode === k ? 'active' : ''}" data-act="r-mode" data-k="${k}">${l}</button>`).join('')}</div>
      ${RPT.mode === 'month' ? `<label class="field"><span>Mês</span><input class="input" type="month" id="r-from" value="${RPT.from}"></label>` :
      RPT.mode === 'range' ? `<div class="fields"><label class="field"><span>De</span><input class="input" type="month" id="r-from" value="${RPT.from}"></label><label class="field"><span>Até</span><input class="input" type="month" id="r-to" value="${RPT.to}"></label></div>` :
        `<label class="field"><span>Ano (fechamento anual)</span><input class="input" type="number" id="r-year" value="${RPT.year}" min="2020" max="2100"></label>`}
    </div>
    <div class="card stack"><h3>Notas / planejamento para o próximo mês</h3>
      <textarea class="input" id="r-notes" rows="6" placeholder="Opcional. Aparece no rodapé do relatório.">${esc(RPT.notes)}</textarea>
      <p class="small muted">O relatório sai em folha A4, fundo branco e pouca tinta. Em “Baixar PDF”, escolha <b>Salvar como PDF</b> na janela de impressão.</p>
      <div class="row wrap"><button class="btn" data-act="r-go" data-k="pdf">${ic('download')} Baixar PDF</button><button class="btn ghost" data-act="r-go" data-k="share">${ic('share-2')} Compartilhar</button><button class="btn line" data-act="r-go" data-k="print">${ic('printer')} Imprimir</button></div>
    </div></div>`;
}
function readReportForm() {
  RPT.scope = $('input[name=r-scope]:checked')?.value || RPT.scope;
  if ($('#r-from')) RPT.from = $('#r-from').value || RPT.from;
  if ($('#r-to')) RPT.to = $('#r-to').value || RPT.to;
  if ($('#r-year')) RPT.year = $('#r-year').value || RPT.year;
  RPT.notes = $('#r-notes')?.value || '';
}
document.addEventListener('change', e => { if (e.target.name === 'r-scope') { readReportForm(); render(); } });
Object.assign(ACTIONS, {
  'r-mode': d => { readReportForm(); RPT.mode = d.k; render(); },
  'r-go': d => generateReport(d.k),
});

async function generateReport(action = 'print') {
  readReportForm();
  let from = RPT.from, to = RPT.mode === 'range' ? RPT.to : RPT.from;
  if (RPT.mode === 'year') { from = `${RPT.year}-01`; to = `${RPT.year}-12`; }
  if (to < from) [from, to] = [to, from];
  const scope = RPT.scope;
  const need = scope === 'casa' ? [] : scope === 'all' ? PEOPLE : [scope];
  const docs = { casa: DB.casa };
  for (const p of need) {
    if (scope !== 'all' && UI.profile === p && DB.priv[p]) { docs[p] = DB.priv[p]; continue; }
    if (!hasPin(p)) { toast(`${PROFILES[p].name} ainda não criou o perfil`); return; }
    const d = await askPin(p, `PIN de ${PROFILES[p].name}`); if (!d) return;
    docs[p] = d;
  }
  const html = buildReport(scope, docs, from, to, RPT.notes);
  $('#print-root').innerHTML = html;
  if (action === 'share') return shareReport(html, scope, from, to);
  if (action === 'pdf') toast('Na janela que abrir, escolha “Salvar como PDF”.');
  setTimeout(() => window.print(), action === 'pdf' ? 600 : 50);
}

function buildReport(scope, docs, from, to, notes) {
  const live = d => COLLS.reduce((o, c) => (o[c] = (d?.[c] || []).filter(x => !x.deleted), o), {});
  const sources = scope === 'all' ? ['thais', 'romulo', 'casa'] : [scope];
  const L = sources.map(s => ({ s, ...live(docs[s]) }));
  let txs = L.flatMap(x => x.tx.map(t => ({ ...t, _p: x.s })));
  if (scope === 'all') txs = txs.filter(t => !findCat(t.category).internal); // transferências internas não duplicam o patrimônio
  const moves = L.flatMap(x => x.moves);
  const start = `${from}-01`, end = `${to}-${pad(daysIn(to))}`;
  const inPer = t => txMonth(t) >= from && txMonth(t) <= to;
  const per = txs.filter(inPer).sort((a, b) => a.date.localeCompare(b.date));
  const tot = monthTotals(per);
  const ini = balanceOf(txs, moves, start, true);
  const netBox = sum(moves.filter(m => m.date >= start && m.date <= end && m.kind !== 'rendimento'), m => (m.kind === 'guardar' ? m.amount : -m.amount));
  const fin = round2(ini + tot.inc - tot.exp - netBox);
  const boxTot = sum(moves.filter(m => m.date <= end), m => (m.kind === 'resgatar' ? -m.amount : m.amount));
  const cats = byCategory(per);
  const catTot = sum(cats, c => c.value) || 1;
  const name = { casa: 'Nossa Casa', thais: 'Thaís — Pessoal', romulo: 'Rômulo — Pessoal', all: 'Relatório Consolidado' }[scope];
  const band = { casa: '#a9d8bf', thais: '#f2b8c9', romulo: '#a9cbef', all: 'linear-gradient(90deg,#f2b8c9,#a9cbef,#a9d8bf)' }[scope];
  const period = from === to ? monthLabel(from) : (from.endsWith('-01') && to.endsWith('-12') && from.slice(0, 4) === to.slice(0, 4) ? `Ano de ${from.slice(0, 4)}` : `${monthLabel(from)} a ${monthLabel(to)}`);
  const months = []; for (let m = from; m <= to; m = addMonths(m, 1)) months.push(m);
  const split = (scope === 'casa' || scope === 'all') ? `<h2>Acerto proporcional</h2><table><thead><tr><th>Mês</th><th class="r">Total casa</th><th class="r">Thaís (%)</th><th class="r">Cota Thaís</th><th class="r">Pago Thaís</th><th class="r">Rômulo (%)</th><th class="r">Cota Rômulo</th><th class="r">Pago Rômulo</th></tr></thead><tbody>${months.map(m => { const sp = splitFor(m); const ct = contributed('thais', m).total, cr = contributed('romulo', m).total; return `<tr><td>${monthShort(m)}</td><td class="r">${money(sp.house)}</td><td class="r">${pct(sp.share.thais * 100)}</td><td class="r">${money(sp.owe.thais)}</td><td class="r">${money(ct)}${kvGet('casa', `settle:thais:${m}`, null) ? ' ' + ic('check') + '' : ''}</td><td class="r">${pct(sp.share.romulo * 100)}</td><td class="r">${money(sp.owe.romulo)}</td><td class="r">${money(cr)}${kvGet('casa', `settle:romulo:${m}`, null) ? ' ' + ic('check') + '' : ''}</td></tr>`; }).join('')}</tbody></table>` : '';
  return `<div class="pr">
    <div class="pr-band" style="background:${band}"></div>
    <div class="pr-head"><div><h1>${name}</h1><div>${period}</div></div><div style="text-align:right;font-size:9pt;color:#666">Nossas Finanças<br>Emitido em ${dateBR(todayISO())}</div></div>
    <h2>Resumo</h2>
    <div class="pr-sum"><div>Saldo inicial<b>${money(ini)}</b></div><div>Receitas<b>${money(tot.inc)}</b></div><div>Despesas<b>${money(tot.exp)}</b></div><div>Saldo final<b>${money(fin)}</b></div><div>Total em caixinhas<b>${money(boxTot)}</b></div></div>
    ${split}
    <h2>Despesas por categoria</h2>
    <table><thead><tr><th>Categoria</th><th class="r">Valor</th><th class="r">%</th></tr></thead><tbody>${cats.length ? cats.map(c => `<tr><td>${esc(c.name)}</td><td class="r">${money(c.value)}</td><td class="r">${pct(c.value / catTot * 100)}</td></tr>`).join('') : '<tr><td colspan="3">Sem despesas no período.</td></tr>'}</tbody></table>
    <h2>Lançamentos</h2>
    <table><thead><tr><th>Data</th><th>Descrição/Loja</th>${scope === 'all' ? '<th>Perfil</th>' : ''}<th>Categoria</th><th>Cartão/Pagamento</th><th>Parcela</th><th class="r">Valor (R$)</th></tr></thead><tbody>
    ${per.length ? per.map(t => `<tr><td>${dateBR(t.date)}</td><td>${esc(t.desc || findStore(t.store)?.name || t.store || '—')}${t.desc && t.store ? ` <span style="color:#777">· ${esc(findStore(t.store)?.name || t.store)}</span>` : ''}</td>${scope === 'all' ? `<td>${PROFILES[t._p].name}</td>` : ''}<td>${esc(findCat(t.category).name)}</td><td>${esc(paymentLabel(t.payment))}</td><td>${t.inst ? `${t.inst.k}/${t.inst.n}` : '—'}</td><td class="r">${t.type === 'receita' ? '' : '−'}${money(t.amount)}</td></tr>`).join('') : `<tr><td colspan="${scope === 'all' ? 7 : 6}">Nenhum lançamento no período.</td></tr>`}
    </tbody></table>
    <h2>Notas / planejamento para o próximo mês</h2>
    <div class="pr-notes">${esc(notes) || '&nbsp;'}</div>
    <div class="pr-foot">Relatório gerado pelo app Nossas Finanças</div></div>`;
}

const PRINT_CSS = `body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#222;font-size:10.5pt;max-width:780px;margin:24px auto;padding:0 16px}@page{size:A4;margin:14mm 13mm}h1{font-size:17pt;margin:0}h2{font-size:12pt;margin:18px 0 8px}.pr-band{height:6px;border-radius:3px;margin-bottom:12px}.pr-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #ccc;padding-bottom:8px;margin-bottom:14px}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:8.5pt;text-transform:uppercase;color:#666;border-bottom:1px solid #999;padding:5px 4px}td{border-bottom:1px solid #e3e3e3;padding:5px 4px;vertical-align:top}.r{text-align:right}tr{page-break-inside:avoid}.pr-sum{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.pr-sum div{border:1px solid #ddd;border-radius:6px;padding:7px 8px}.pr-sum b{display:block;font-size:11pt;margin-top:3px}.pr-notes{border:1px solid #ccc;border-radius:6px;min-height:90px;padding:8px;white-space:pre-wrap}.pr-foot{margin-top:18px;font-size:8pt;color:#888;text-align:center}`;
async function shareReport(html, scope, from, to) {
  const doc = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório ${scope} ${from}</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`;
  const file = new File([doc], `relatorio-${scope}-${from}${to !== from ? '-a-' + to : ''}.html`, { type: 'text/html' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Relatório financeiro' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  toast('Relatório baixado. Abra o arquivo para ver ou enviar.');
}
