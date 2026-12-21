'use strict';
/* Fontes de renda, casamento e lojas personalizadas. */

/* =================== fontes de renda =================== */
const DEFAULT_SOURCES = {
  thais: [
    { id: 'vm', name: 'Escritório VM', kind: 'emprego' },
    { id: 'tg', name: 'Escritório TG', kind: 'emprego' },
    { id: 'freela', name: 'Freelancer', kind: 'avulsa', note: 'Trabalhos para outros escritórios de arquitetura' },
  ],
  romulo: [
    { id: 'maxion', name: 'Iochpe-Maxion', kind: 'emprego', note: 'CLT' },
  ],
};
const incomeSources = p => kvGet(p, 'sources', null) || DEFAULT_SOURCES[p] || [];
const incId = (src, part, ym) => `inc_${src}_${part}_${ym}`;

function incomeSourcesHTML(p, ym) {
  const srcs = incomeSources(p), mon = MONTHS[Number(ym.slice(5)) - 1];
  return `<div class="card section"><div class="card-title"><h3>Minhas fontes de renda · ${mon}</h3><button class="btn sm ghost" data-act="src-new">+ Adicionar outra renda</button></div>
    <div class="grid auto" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr))">${srcs.map(src => {
      const items = all(p, 'tx').filter(t => t.type === 'receita' && t.source === src.id && txMonth(t) === ym);
      const total = sum(items, t => t.amount);
      const prop = src.proportional !== false;
      const body = src.kind === 'emprego'
        ? ['fixo', 'he'].map(part => { const t = getItem(p, 'tx', incId(src.id, part, ym)); return `<label class="field" style="margin-top:10px"><span>${part === 'fixo' ? 'Salário fixo' : 'Horas extras'}</span>${moneyField('', t ? t.amount : '', { attrs: `data-inc="${src.id}" data-part="${part}"` })}</label>`; }).join('')
        : `<div class="list" style="margin-top:6px">${items.map(t => `<div class="row small" style="padding:7px 0;border-bottom:1px solid var(--line);cursor:pointer" data-act="edit-tx" data-id="${t.id}"><span class="grow ellipsis">${esc(t.desc || 'Trabalho')} <span class="muted">· ${dateBR(t.date)}</span></span><b class="num pos">${money(t.amount)}</b></div>`).join('') || '<div class="small muted" style="padding:6px 0">Nenhum trabalho lançado neste mês.</div>'}</div>
           <button class="btn sm ghost" style="margin-top:10px" data-act="src-add" data-src="${src.id}">${src.id === 'freela' ? 'Abrir escritórios e projetos' : '+ Lançar valor'}</button>`;
      return `<div class="src-card">
        <div class="row between"><div><b>${esc(src.name)}</b>${src.note ? `<div class="small muted">${esc(src.note)}</div>` : ''}</div><button class="icon-btn" data-act="src-edit" data-src="${src.id}" aria-label="Editar">${ic('pencil')}</button></div>
        ${body}
        <div class="row between small" style="margin-top:12px"><label class="row" style="gap:8px"><span class="switch"><input type="checkbox" data-act="src-prop" data-src="${src.id}" ${prop ? 'checked' : ''}><i></i></span>Conta na renda do mês</label><span>Total <b class="num">${money(total)}</b></span></div>
      </div>`;
    }).join('')}</div></div>`;
}
function upsertIncome(p, srcId, part, ym, value) {
  const src = incomeSources(p).find(s => s.id === srcId); if (!src) return;
  const id = incId(srcId, part, ym), cur = getItem(p, 'tx', id);
  if (!(value > 0)) { if (cur) del(p, 'tx', id); return; }
  put(p, 'tx', { ...(cur || {}), id, type: 'receita', amount: value, date: cur?.date || (ym === curMonth() ? todayISO() : `${ym}-05`), category: part === 'fixo' ? 'salario' : 'horaextra', desc: `${src.name} · ${part === 'fixo' ? 'Salário fixo' : 'Horas extras'}`, source: srcId, proportional: src.proportional !== false });
}
function saveSources(p, list) { kvSet(p, 'sources', list); }
function openSource(p, id) {
  const list = incomeSources(p), src = id ? list.find(s => s.id === id) : { name: '', kind: 'emprego', note: '' };
  const m = openModal(`${modalHead(id ? 'Editar fonte de renda' : 'Nova fonte de renda')}<div class="modal-body stack">
    <label class="field"><span>Nome</span><input class="input" id="s-name" value="${esc(src.name)}" placeholder="Ex.: Escritório XYZ"></label>
    <label class="field"><span>Observação</span><input class="input" id="s-note" value="${esc(src.note || '')}" placeholder="Opcional"></label>
    <label class="field"><span>Tipo</span><select class="input" id="s-kind"><option value="emprego" ${src.kind === 'emprego' ? 'selected' : ''}>Emprego (salário fixo + horas extras)</option><option value="avulsa" ${src.kind === 'avulsa' ? 'selected' : ''}>Avulsa (vários lançamentos no mês)</option></select></label></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="s-del" style="margin-right:auto">Remover</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="s-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#s-del')?.addEventListener('click', () => confirmModal(`Remover “${esc(src.name)}” da lista? Os valores já lançados continuam no extrato.`, 'Remover', () => saveSources(p, list.filter(s => s.id !== id))));
  m.querySelector('#s-ok').addEventListener('click', () => {
    const item = { ...src, id: src.id || 'src_' + uid(), name: val(m, '#s-name').trim() || 'Renda', note: val(m, '#s-note').trim(), kind: val(m, '#s-kind') };
    saveSources(p, id ? list.map(s => (s.id === id ? item : s)) : [...list, item]);
    closeModal(); render();
  });
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.inc) { upsertIncome(UI.profile, el.dataset.inc, el.dataset.part, UI.month, parseMoney(el.value)); render(); }
  if (el.dataset.act === 'src-prop') {
    const p = UI.profile, list = incomeSources(p).map(s => (s.id === el.dataset.src ? { ...s, proportional: el.checked } : s));
    saveSources(p, list);
    all(p, 'tx').filter(t => t.source === el.dataset.src).forEach(t => put(p, 'tx', { ...t, proportional: el.checked }));
    render();
  }
});

/* =================== freelancer =================== */
/* Escritórios > projetos (horas × valor da hora) > recebimentos (lançamentos de receita). */
const freelaJobs = p => all(p, 'tx').filter(t => t.type === 'receita' && t.source === 'freela');
const fmtHours = h => (Math.round((h || 0) * 100) / 100).toLocaleString('pt-BR') + ' h';
const myRate = p => Number(kvGet(p, 'freelaRate', 0)) || 0;
const fOffices = p => all(p, 'freela').filter(x => x.kind === 'office');
const fProjects = p => all(p, 'freela').filter(x => x.kind === 'project');
const projValue = x => (x.value != null && x.value !== '' ? Number(x.value) : round2((x.hours || 0) * (x.rate || 0)));
function officeList(p) {
  const offs = fOffices(p).map(o => ({ ...o }));
  // escritórios que só existem em recebimentos antigos (antes dos projetos)
  freelaJobs(p).forEach(t => { const n = (t.office || '').trim(); if (n && !offs.some(o => norm(o.name) === norm(n))) offs.push({ id: 'legacy:' + n, name: n, kind: 'office', legacy: true }); });
  return offs.map(o => {
    const projects = fProjects(p).filter(x => x.officeId === o.id).map(x => {
      const recs = freelaJobs(p).filter(t => t.projectId === x.id), received = sum(recs, t => t.amount), value = projValue(x);
      return { ...x, value, received, owed: Math.max(round2(value - received), 0), recs };
    }).sort((a, b) => b.owed - a.owed || (b.date || '').localeCompare(a.date || ''));
    const loose = freelaJobs(p).filter(t => !t.projectId && norm((t.office || '').trim()) === norm(o.name));
    return { ...o, projects, loose, owed: sum(projects, x => x.owed), received: sum(projects, x => x.received) + sum(loose, t => t.amount), value: sum(projects, x => x.value), hours: sum(projects, x => x.hours || 0) };
  }).sort((a, b) => b.owed - a.owed || b.received - a.received || a.name.localeCompare(b.name));
}
async function ensureOffice(p, id) {
  if (!String(id).startsWith('legacy:')) return id;
  return put(p, 'freela', { kind: 'office', name: id.slice(7) }).id;
}
VIEWS.freela = () => {
  const p = UI.profile, ym = UI.month, year = ym.slice(0, 4), mon = MONTHS[Number(ym.slice(5)) - 1];
  const offices = officeList(p), jobs = freelaJobs(p);
  const owed = sum(offices, o => o.owed), monthRec = sum(jobs.filter(t => txMonth(t) === ym), t => t.amount), yearRec = sum(jobs.filter(t => txMonth(t).startsWith(year)), t => t.amount);
  const rate = myRate(p), RED = '#B42318';
  const debtors = offices.filter(o => o.owed > 0);
  return `<div class="grid g3">
    <div class="card hero"><div class="label">${ic('laptop')} A receber dos escritórios</div><div class="big num">${money(owed)}</div><div class="small" style="opacity:.92;margin-top:10px">${debtors.length ? debtors.slice(0, 3).map(o => `${esc(o.name)} ${money(o.owed)}`).join(' · ') : 'Ninguém te devendo agora'}</div></div>
    <div class="card stat"><div class="label"><span class="dot-ic">${ic('arrow-up-right')}</span>Recebido em ${mon}</div><div class="val num pos">${money(monthRec)}</div><div class="sub">No ano de ${year}: <b class="num">${money(yearRec)}</b></div></div>
    <div class="card stat"><div class="label"><span class="dot-ic">${ic('clock')}</span>Minha hora vale</div><div class="val num">${rate ? money(rate) : '—'}</div><div class="sub"><button class="btn sm ghost" data-act="freela-rate">${rate ? 'Alterar' : 'Definir valor da hora'}</button></div></div>
  </div>
  <div class="section row between wrap" style="gap:10px"><h3 style="margin:0">Escritórios</h3><div class="row wrap" style="gap:8px"><button class="btn sm line" data-act="freela-office">+ Novo escritório</button><button class="btn sm" data-act="freela-proj">+ Novo projeto</button></div></div>
  ${offices.length ? `<div class="grid g2">${offices.map(o => `<div class="card">
    <div class="card-title"><div><h3 class="row" style="gap:8px">${ic('building-2', 20)} ${esc(o.name)}</h3><div class="small muted">${o.projects.length} projeto(s)${o.hours ? ` · ${fmtHours(o.hours)}` : ''} · recebido ${money(o.received)}</div></div>
      <div style="text-align:right"><div class="small muted">Te deve</div><b class="num" style="font-size:1.2rem;color:${o.owed ? RED : 'var(--ok)'}">${money(o.owed)}</b></div></div>
    ${o.projects.map(x => `<div class="detail-row" style="cursor:pointer;align-items:flex-start" data-act="freela-proj" data-id="${x.id}">
      <div class="grow"><b>${esc(x.name)}</b><div class="small muted">${x.hours ? `${fmtHours(x.hours)} × ${money(x.rate)} = ` : ''}<b class="num">${money(x.value)}</b>${x.date ? ` · ${dateBR(x.date)}` : ''}</div>
        <div class="small">Recebido <b class="num pos">${money(x.received)}</b>${x.owed ? ` · falta <b class="num" style="color:${RED}">${money(x.owed)}</b>` : ' · <span class="pos">quitado</span>'}</div></div>
      ${x.owed ? `<button class="btn sm" data-act="freela-receive" data-id="${x.id}">Receber</button>` : ''}</div>`).join('') || '<div class="small muted" style="padding:6px 0">Nenhum projeto ainda.</div>'}
    ${o.loose.length ? `<div class="small muted" style="margin-top:10px;font-weight:600">Recebimentos sem projeto</div>${o.loose.map(t => `<div class="row between small" style="padding:6px 0;cursor:pointer" data-act="freela-edit" data-id="${t.id}"><span>${dateBR(t.date)}${t.hours ? ` · ${fmtHours(t.hours)}` : ''}</span><b class="num pos">${money(t.amount)}</b></div>`).join('')}` : ''}
    <button class="btn sm ghost" style="margin-top:10px" data-act="freela-proj" data-office="${esc(o.id)}">+ Projeto neste escritório</button>
    ${o.legacy ? '' : `<button class="btn sm ghost" style="margin-top:10px" data-act="freela-office" data-id="${o.id}">Editar escritório</button>`}
  </div>`).join('')}</div>`
  : `<div class="card empty"><div class="e-ic">${ic('building-2')}</div>Cadastre os escritórios para quem você faz freela.<br><span class="small">Dentro de cada um, lance os projetos com as horas e o valor da sua hora. O app calcula quanto cada projeto vale e quanto ainda falta receber.</span></div>`}`;
};
function openFreelaRate(p) {
  const m = openModal(`${modalHead('Quanto vale a minha hora')}<div class="modal-body stack">
    ${moneyField('fr-myrate', myRate(p) || '', { big: true })}
    <p class="small muted">Usado como sugestão nos projetos novos. Você pode mudar o valor em cada projeto.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fr-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#fr-ok').addEventListener('click', () => { kvSet(p, 'freelaRate', parseMoney(val(m, '#fr-myrate'))); closeModal(); render(); });
}
function openFreelaOffice(p, id) {
  const o = id ? getItem(p, 'freela', id) : { kind: 'office', name: '' };
  const m = openModal(`${modalHead(id ? 'Editar escritório' : 'Novo escritório')}<div class="modal-body stack">
    <label class="field"><span>Nome do escritório</span><input class="input" id="fo-name" value="${esc(o.name)}" placeholder="Ex.: Silva Arquitetura"></label>
    <label class="field"><span>Contato (opcional)</span><input class="input" id="fo-contact" value="${esc(o.contact || '')}" placeholder="Nome, telefone…"></label></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="fo-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fo-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#fo-del')?.addEventListener('click', () => {
    if (fProjects(p).some(x => x.officeId === id)) return toast('Exclua ou mova os projetos deste escritório antes');
    confirmModal(`Excluir “${esc(o.name)}”?`, 'Excluir', () => del(p, 'freela', id));
  });
  m.querySelector('#fo-ok').addEventListener('click', () => {
    const name = val(m, '#fo-name').trim(); if (!name) return toast('Informe o nome');
    const saved = put(p, 'freela', { ...o, name, contact: val(m, '#fo-contact').trim() });
    if (id && o.name !== name) freelaJobs(p).filter(t => norm(t.office || '') === norm(o.name)).forEach(t => put(p, 'tx', { ...t, office: name }));
    closeModal(); toast(id ? 'Escritório atualizado' : 'Escritório criado'); render(); return saved;
  });
}
function openFreelaProject(p, id, officeId) {
  const x = id ? getItem(p, 'freela', id) : { kind: 'project', officeId: officeId || '', name: '', hours: '', rate: myRate(p) || '', value: null, date: todayISO(), notes: '' };
  const offices = officeList(p);
  if (!offices.length) { toast('Cadastre um escritório primeiro'); return openFreelaOffice(p); }
  const recs = id ? freelaJobs(p).filter(t => t.projectId === id).sort((a, b) => a.date.localeCompare(b.date)) : [];
  let manual = id ? x.value != null && round2((x.hours || 0) * (x.rate || 0)) !== Number(x.value) : false;
  const m = openModal(`${modalHead(id ? esc(x.name) : 'Novo projeto')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>Escritório</span><select class="input" id="fp-office">${offices.map(o => `<option value="${esc(o.id)}" ${o.id === x.officeId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
    <label class="field full"><span>Projeto</span><input class="input" id="fp-name" value="${esc(x.name)}" placeholder="Ex.: Executivo casa Alphaville"></label>
    <label class="field"><span>Horas trabalhadas</span><input class="input" type="number" min="0" step="0.25" id="fp-hours" value="${x.hours || ''}" placeholder="Ex.: 40"></label>
    <label class="field"><span>Valor da minha hora</span>${moneyField('fp-rate', x.rate || '')}</label>
    <label class="field"><span>Valor do projeto</span>${moneyField('fp-value', id ? projValue(x) : '')}</label>
    <label class="field"><span>Data</span><input class="input" type="date" id="fp-date" value="${x.date || todayISO()}"></label>
    <label class="field full"><span>Observações</span><input class="input" id="fp-notes" value="${esc(x.notes || '')}" placeholder="Opcional"></label></div>
    <p class="small muted" id="fp-calc"></p>
    ${id ? `<div class="card" style="background:var(--c-50);box-shadow:none;padding:14px"><div class="row between"><b>Recebimentos</b><button type="button" class="btn sm" data-act="freela-receive" data-id="${id}">+ Receber</button></div>
      ${recs.map(t => `<div class="row between small" style="padding:6px 0;border-bottom:1px solid var(--line);cursor:pointer" data-act="freela-edit" data-id="${t.id}"><span>${dateBR(t.date)}${t.receipts?.length ? ` ${ic('paperclip', 12)}` : ''}</span><b class="num pos">${money(t.amount)}</b></div>`).join('') || '<div class="small muted" style="padding-top:6px">Nada recebido ainda.</div>'}</div>` : ''}</div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="fp-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fp-ok">Salvar</button></div>`);
  const calc = () => {
    const h = Number(val(m, '#fp-hours')) || 0, r = parseMoney(val(m, '#fp-rate'));
    m.querySelector('#fp-calc').textContent = h && r ? `${fmtHours(h)} × ${money(r)} = ${money(h * r)}${manual ? ' (você ajustou o valor do projeto)' : ''}` : 'Informe as horas e o valor da hora para calcular o valor do projeto.';
    if (h && r && !manual) m.querySelector('#fp-value').value = round2(h * r).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  m.querySelector('#fp-hours').addEventListener('input', calc); m.querySelector('#fp-rate').addEventListener('input', calc);
  m.querySelector('#fp-value').addEventListener('input', () => { manual = true; calc(); });
  calc();
  m.querySelector('#fp-del')?.addEventListener('click', () => confirmModal(`Excluir o projeto “${esc(x.name)}”? Os recebimentos continuam no extrato.`, 'Excluir', () => { recs.forEach(t => put(p, 'tx', { ...t, projectId: null })); del(p, 'freela', id); render(); }));
  m.querySelector('#fp-ok').addEventListener('click', async () => {
    const name = val(m, '#fp-name').trim(); if (!name) return toast('Dê um nome ao projeto');
    const officeId = await ensureOffice(p, val(m, '#fp-office'));
    const hours = Number(val(m, '#fp-hours')) || 0, rate = parseMoney(val(m, '#fp-rate')), value = parseMoney(val(m, '#fp-value')) || round2(hours * rate);
    put(p, 'freela', { ...x, officeId, name, hours, rate, value, date: val(m, '#fp-date'), notes: val(m, '#fp-notes').trim() });
    closeModal(); toast(id ? 'Projeto atualizado' : 'Projeto criado'); render();
  });
}
/* recebimento: novo (de um projeto) ou edição de um já lançado */
function openFreela(p, txId, projectId) {
  const t = txId ? getItem(p, 'tx', txId) : null;
  projectId = projectId || t?.projectId || null;
  const proj = projectId ? getItem(p, 'freela', projectId) : null;
  const office = proj ? (fOffices(p).find(o => o.id === proj.officeId)?.name || '') : (t?.office || '');
  const projInfo = proj ? officeList(p).flatMap(o => o.projects).find(x => x.id === projectId) : null;
  const src = incomeSources(p).find(s => s.id === 'freela');
  const f = t || { date: todayISO(), amount: projInfo ? projInfo.owed : '', proportional: src ? src.proportional !== false : true, receipts: [] };
  const rcs = [...(f.receipts || [])];
  const m = openModal(`${modalHead(t ? 'Recebimento de freela' : 'Receber')}<div class="modal-body stack">
    <div class="card soft small">${ic('building-2', 16)} <b>${esc(office || 'Sem escritório')}</b>${proj ? ` · ${esc(proj.name)}` : ''}${projInfo ? `<div class="muted" style="margin-top:4px">Projeto ${money(projInfo.value)} · recebido ${money(projInfo.received)} · falta ${money(projInfo.owed)}</div>` : ''}</div>
    ${moneyField('fr-amount', f.amount || '', { big: true })}
    <label class="field"><span>Data do recebimento</span><input class="input" type="date" id="fr-date" value="${f.date}"></label>
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante</div><div class="fr-rc"></div></div>
    <label class="row small" style="gap:8px"><span class="switch"><input type="checkbox" id="fr-prop" ${f.proportional !== false ? 'checked' : ''}><i></i></span>Conta na renda do mês (entra na divisão das contas da casa)</label></div>
    <div class="modal-foot">${t ? '<button class="btn danger" id="fr-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fr-ok">Salvar</button></div>`, { sm: true });
  const drawRc = () => { const b = m.querySelector('.fr-rc'); b.innerHTML = receiptsHTML(rcs, { p }); bindReceipts(b, p, rcs, drawRc); };
  drawRc();
  m.querySelector('#fr-del')?.addEventListener('click', () => confirmModal('Excluir este recebimento?', 'Excluir', () => { del(p, 'tx', t.id); render(); }));
  m.querySelector('#fr-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#fr-amount')); if (!(amount > 0)) return toast('Informe o valor recebido');
    put(p, 'tx', { ...(t || {}), id: t ? t.id : uid(), type: 'receita', category: 'freela', source: 'freela', amount, date: val(m, '#fr-date') || todayISO(), invoice: null, office, projectId, desc: proj ? `${proj.name} · ${office}` : (t?.desc || `Freela · ${office}`), proportional: m.querySelector('#fr-prop').checked, payment: t?.payment || 'pix', receipts: rcs });
    closeModal(); toast(t ? 'Recebimento atualizado' : 'Recebimento lançado'); render();
  });
}

/* =================== casamento =================== */
/* entrada + pagamentos registrados = já pago; contratado − já pago = a pagar */
const wPayments = w => (w.payments || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
const wEntrada = w => (w.entrada != null ? Number(w.entrada) || 0 : Math.max(round2((w.paid || 0) - wPayments(w)), 0));
const wPaid = w => round2(wEntrada(w) + wPayments(w));
const wName = w => w.supplier || w.what || 'Fornecedor';
const isGift = w => w.payer === 'presente';
const giverName = w => w.giver || 'Presente';
/* parte do presente: quanto quem dá vai cobrir; o resto é do casal */
const wGift = w => (isGift(w) ? Math.min(Math.max(w.giftAmount != null ? Number(w.giftAmount) || 0 : (w.total || 0), 0), w.total || 0) : 0);
const paidBy = (w, who) => round2((((w.entradaBy || 'casal') === who) ? wEntrada(w) : 0) + (w.payments || []).filter(x => (x.by || 'casal') === who).reduce((a, x) => a + (Number(x.amount) || 0), 0));
function weddingSplit(w) {
  const gift = wGift(w), ours = round2((w.total || 0) - gift);
  const paidUs = paidBy(w, 'casal'), paidGift = paidBy(w, 'presente');
  return { gift, ours, paidUs, paidGift, leftUs: Math.max(round2(ours - paidUs), 0), leftGift: Math.max(round2(gift - paidGift), 0) };
}
function weddingStatus(w) {
  const sp = weddingSplit(w), paid = wPaid(w), left = sp.leftUs;
  const giftLbl = isGift(w) ? (sp.gift >= (w.total || 0) ? `Presente de ${giverName(w)}` : `Parte presente de ${giverName(w)}`) : '';
  if (w.total > 0 && sp.leftUs <= 0 && sp.leftGift <= 0) return { k: 'pago', label: giftLbl ? `Pago · ${giftLbl.toLowerCase()}` : 'Pago', cls: 'ok', left, paid, sp, giftLbl };
  const late = w.deadline && w.deadline < todayISO();
  if (!sp.leftUs && sp.leftGift) return { k: 'presente', label: giftLbl, cls: 'gift', left, paid, sp, giftLbl };
  if (paid > 0) return { k: 'entrada', label: late ? 'Pagando · vencido' : 'Pagando', cls: late ? 'late' : 'pend', left, paid, sp, giftLbl };
  return { k: 'falta', label: late ? 'A pagar · vencido' : 'A pagar', cls: late ? 'late' : 'pend', left, paid, sp, giftLbl };
}
const instText = w => (w.instTotal ? `${w.instPaid || 0}/${w.instTotal} parcelas · ${(w.instPaid || 0) >= w.instTotal ? 'todas pagas' : `faltam ${w.instTotal - (w.instPaid || 0)}`}` : '');
VIEWS.casamento = () => {
  const items = all('casa', 'wedding').sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || wName(a).localeCompare(wName(b)));
  const sps = items.map(weddingSplit);
  const total = sum(items, w => w.total), giftTot = sum(sps, x => x.gift), oursTot = round2(total - giftTot);
  const paidUs = sum(sps, x => Math.min(x.paidUs, x.ours)), paidGift = sum(sps, x => Math.min(x.paidGift, x.gift));
  const leftUs = sum(sps, x => x.leftUs), leftGift = sum(sps, x => x.leftGift);
  const next = items.find(w => weddingStatus(w).left > 0 && w.deadline);
  const RED = '#B42318';
  const stat = (icon, top, who, v, color, sub) => `<div class="card stat"><div class="label"><span class="dot-ic">${ic(icon)}</span><span class="wl"><b>${top}</b><span>${who}</span></span></div><div class="val num" style="color:${color}">${money(v)}</div><div class="sub">${sub}</div></div>`;
  return `<div class="card hero"><div class="label">${ic('rings')} Total do casamento</div><div class="big num">${money(total)}</div><div class="small" style="opacity:.92;margin-top:10px">Parte dos noivos ${money(oursTot)}${giftTot ? ` · ${ic('gift', 14)} presentes ${money(giftTot)}` : ''}</div></div>
  <div class="grid g2 section wed-stats">
    ${stat('check', 'Pago', 'noivos', paidUs, 'var(--ok)', oursTot ? pct(paidUs / oursTot * 100) + ' da parte dos noivos' : '—')}
    ${stat('gift', 'Pago', 'presentes', paidGift, 'var(--ok)', giftTot ? pct(paidGift / giftTot * 100) + ' dos presentes' : 'Nenhum presente ainda')}
    ${stat('hourglass', 'A pagar', 'noivos', leftUs, RED, next ? `Próximo: ${esc(wName(next))} até ${dateBR(next.deadline)}` : (leftUs ? 'Sem data limite cadastrada' : 'Nada pendente'))}
    ${stat('gift', 'A pagar', 'presentes', leftGift, RED, leftGift ? items.filter(w => weddingSplit(w).leftGift > 0).map(w => `${esc(giverName(w))}: ${money(weddingSplit(w).leftGift)}`).slice(0, 3).join(' · ') : 'Nada pendente')}
  </div>
  <div class="card section"><div class="card-title"><h3>Fornecedores</h3><div class="row wrap"><button class="btn sm line" data-act="wed-import">${ic('upload')} Importar planilha</button><button class="btn sm" data-act="wed-edit">+ Adicionar fornecedor</button></div></div>
    ${items.length ? `<div class="wed-row head"><span>Fornecedor</span><span>Descrição</span><span>Contratado</span><span>Já pago</span><span>A pagar</span><span>Data limite</span><span>Status</span></div>
    ${items.map(w => { const st = weddingStatus(w), sp = st.sp, it = instText(w); return `<div class="wed-row" data-act="wed-edit" data-id="${w.id}">
      <b class="ellipsis">${esc(wName(w))}</b><span class="w-sup ellipsis">${esc(w.supplier ? (w.what || '—') : '—')}</span><span class="w-tot num">${money(w.total)}${sp.gift ? `<div class="small muted">${ic('gift', 12)} presente ${money(sp.gift)}</div>` : ''}</span><span class="w-paid num">${money(st.paid)}${sp.paidGift ? `<div class="small muted">nós ${money(sp.paidUs)} · presente ${money(sp.paidGift)}</div>` : ''}${it ? `<div class="small muted">${it}</div>` : ''}</span>
      <span class="num"><b style="color:${sp.leftUs > 0 ? '#B42318' : 'var(--ok)'}">${money(sp.leftUs)}</b>${sp.leftGift ? `<div class="small" style="color:#B42318">+ ${money(sp.leftGift)} do presente</div>` : ''}</span><span class="w-date">${w.deadline ? dateBR(w.deadline) : '—'}</span>
      <span class="w-st"><span class="pill ${st.cls}">${st.k === 'presente' || (st.giftLbl && st.k !== 'pago') ? ic('gift', 13) + ' ' : ''}${esc(st.k === 'entrada' || st.k === 'falta' ? (st.giftLbl ? st.label + ' · ' + st.giftLbl.toLowerCase() : st.label) : st.label)}</span>${sp.leftUs > 0 || sp.leftGift > 0 ? `<button class="btn sm" data-act="wed-pay" data-id="${w.id}">Pagar</button>` : '<span></span>'}</span></div>`; }).join('')}`
    : `<div class="empty"><div class="e-ic">${ic('rings')}</div>Adicione os fornecedores do casamento um a um ou importe a planilha de vocês.<br><span class="small">Os valores daqui não entram no saldo nem nas despesas do mês da tela inicial.</span></div>`}
  </div>`;
};
const PAY_METHODS = [['pix', 'Pix / transferência'], ['dinheiro', 'Dinheiro'], ['boleto', 'Boleto'], ['debito', 'Cartão de débito'], ['cartao', 'Cartão de crédito']];
const methodSelect = (id, cur = 'pix') => `<select class="input" id="${id}">${PAY_METHODS.map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function methodText(x) {
  if (x.method === 'cartao') return x.cardN > 1 ? `Cartão em ${x.cardN}x de ${money(x.amount / x.cardN)}` : 'Cartão de crédito à vista';
  return (PAY_METHODS.find(m => m[0] === x.method) || [])[1] || '';
}
const whoSelect = (id, cur, giver) => `<select class="input" id="${id}" style="width:auto"><option value="casal" ${cur !== 'presente' ? 'selected' : ''}>Nós</option><option value="presente" ${cur === 'presente' ? 'selected' : ''}>${esc(giver || 'Quem deu o presente')}</option></select>`;
function openWedding(id) {
  const w = id ? getItem('casa', 'wedding', id) : { what: '', supplier: '', total: 0, entrada: 0, deadline: '', notes: '', payments: [], payer: 'casal' };
  let pays = (w.payments || []).map(x => ({ id: x.id || uid(), by: 'casal', ...x })), payer = w.payer || 'casal';
  let newRc = [];
  let giftAll = isGift(w) ? (w.giftAmount == null || wGift(w) >= (w.total || 0)) : false;
  const m = openModal(`${modalHead(id ? esc(wName(w)) : 'Novo fornecedor')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>Fornecedor</span><input class="input" id="w-sup" value="${esc(w.supplier || '')}" placeholder="Ex.: Buffet Sabor & Arte"></label>
    <label class="field full"><span>Descrição</span><input class="input" id="w-what" value="${esc(w.what || '')}" placeholder="Ex.: Buffet, fotógrafo, vestido"></label>
    <label class="field"><span>Contratado (valor total)</span>${moneyField('w-total', w.total)}</label>
    <label class="field"><span>Data limite de pagamento</span><input class="input" type="date" id="w-date" value="${w.deadline || ''}"></label>
    <div class="field full"><span>Quem paga</span><div class="seg" id="w-payer"><button type="button" data-v="casal">${ic('users', 16)} Só nós</button><button type="button" data-v="presente">${ic('gift', 16)} Tem presente (tudo ou uma parte)</button></div></div>
    <div class="full w-g card" style="background:#fbe9f3;box-shadow:none;padding:14px"><div class="fields">
      <label class="field full"><span>Presente de quem?</span><input class="input" id="w-giver" value="${esc(w.giver || '')}" placeholder="Ex.: Meus sogros"></label>
      <div class="field full"><span>Quanto do valor é presente</span><div class="seg" id="w-gall"><button type="button" data-v="1">Tudo</button><button type="button" data-v="0">Uma parte</button></div></div>
      <label class="field" id="w-gamt-f"><span>Valor do presente</span>${moneyField('w-gamt', w.giftAmount != null ? w.giftAmount : '')}</label>
      <div class="field" id="w-gours" style="align-self:end"></div></div></div>
    <label class="field"><span>Entrada</span>${moneyField('w-ent', wEntrada(w))}</label>
    <label class="field w-eby"><span>Entrada paga por</span>${whoSelect('w-entby', w.entradaBy, w.giver)}</label>
    <label class="field"><span>Parcelado em (nº de parcelas)</span><input class="input" type="number" min="0" id="w-inst" value="${w.instTotal || ''}" placeholder="À vista"></label>
    <label class="field"><span>Parcelas já pagas</span><input class="input" type="number" min="0" id="w-instp" value="${w.instPaid || ''}" placeholder="0"></label>
    <label class="field full"><span>Observações</span><input class="input" id="w-notes" value="${esc(w.notes || '')}" placeholder="Opcional"></label></div>
    <div class="card" style="background:var(--c-50);box-shadow:none;padding:14px">
      <div class="row between" style="margin-bottom:6px"><b>Pagamentos ao fornecedor</b><span class="small muted" id="w-instinfo"></span></div>
      <div id="w-pays"></div>
      <div class="w-addpay" style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--line)"><div class="small" style="font-weight:650;margin-bottom:8px">Novo pagamento</div>
        <div class="fields"><label class="field"><span>Valor</span>${moneyField('w-pv', '')}</label><label class="field"><span>Data</span><input class="input" type="date" id="w-pd" value="${todayISO()}"></label>
        <label class="field"><span>Forma de pagamento</span>${methodSelect('w-pm')}</label><label class="field" id="w-pn-f"><span>Parcelas no cartão</span><input class="input" type="number" min="1" max="24" id="w-pn" value="1"></label>
        <label class="field w-eby"><span>Quem pagou</span>${whoSelect('w-pby', 'casal', w.giver)}</label></div>
        <div class="row between wrap" style="gap:8px;margin-top:10px"><div class="w-newrc">${receiptsHTML(newRc, { p: 'casa' })}</div><button type="button" class="btn sm" id="w-padd">+ Adicionar pagamento</button></div></div>
      <div id="w-sum" style="margin-top:12px"></div></div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="w-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="w-ok">Salvar</button></div>`);
  const draft = () => {
    const total = parseMoney(val(m, '#w-total'));
    return { ...w, total, payer, giver: val(m, '#w-giver').trim(), giftAmount: payer === 'presente' ? (giftAll ? total : parseMoney(val(m, '#w-gamt'))) : null, entrada: parseMoney(val(m, '#w-ent')), entradaBy: payer === 'presente' ? val(m, '#w-entby') : 'casal', payments: pays };
  };
  const draw = () => {
    const gv = val(m, '#w-giver').trim() || 'Quem deu o presente';
    m.querySelectorAll('#w-entby option[value=presente], #w-pby option[value=presente]').forEach(o => { o.textContent = gv; });
    m.querySelectorAll('#w-payer button').forEach(b => b.classList.toggle('active', b.dataset.v === payer));
    m.querySelectorAll('#w-gall button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === giftAll));
    m.querySelectorAll('.w-g, .w-eby').forEach(el => { el.style.display = payer === 'presente' ? '' : 'none'; });
    m.querySelector('#w-gamt-f').style.display = giftAll ? 'none' : '';
    const d = draft(), sp = weddingSplit(d), total = d.total;
    m.querySelector('#w-gours').innerHTML = giftAll ? '' : `<div class="small">Nossa parte: <b class="num">${money(sp.ours)}</b></div>`;
    m.querySelector('#w-pays').innerHTML = pays.length ? pays.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(x => `<div class="w-pay" data-pid="${x.id}" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="row between small"><span><b>${dateBR(x.date)}</b>${methodText(x) ? ` · ${methodText(x)}` : ''}${payer === 'presente' ? ` · <span class="muted">${x.by === 'presente' ? esc(gv) : 'Nós'}</span>` : ''}</span><span class="row" style="gap:8px"><b class="num">${money(x.amount)}</b><button type="button" class="icon-btn" data-rm="${x.id}" aria-label="Remover">${ic('x', 16)}</button></span></div><div style="margin-top:6px">${receiptsHTML(x.receipts || [], { p: 'casa' }).replace('class="rc-list"', 'class="rc-list sm"')}</div></div>`).join('') : '<div class="small muted">Nenhum pagamento além da entrada.</div>';
    const it = Number(val(m, '#w-inst')) || 0, ip = Number(val(m, '#w-instp')) || 0;
    m.querySelector('#w-instinfo').textContent = it ? `${Math.min(ip, it)}/${it} parcelas · ${ip >= it ? 'todas pagas' : `faltam ${it - ip}`}` : '';
    const line = (l, v, st = '') => `<div class="row between small" style="${st}"><span>${l}</span><span class="num">${v}</span></div>`;
    m.querySelector('#w-sum').innerHTML = payer === 'presente'
      ? `${line('Contratado', money(total))}${line(`${ic('gift', 12)} Presente de ${esc(gv)}`, money(sp.gift))}${line('Nossa parte', money(sp.ours))}
         <div class="row between" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)"><b>Falta nós pagarmos</b><b class="num" style="color:${sp.leftUs > 0 ? '#B42318' : 'var(--ok)'}">${money(sp.leftUs)}</b></div>
         <div class="row between"><b style="color:#B42318">Falta ${esc(gv)} pagar</b><b class="num" style="color:#B42318">${money(sp.leftGift)}</b></div>
         <div class="small muted" style="margin-top:4px">Já pago: nós ${money(sp.paidUs)} · presente ${money(sp.paidGift)}</div>`
      : `${line('Contratado', money(total))}${line('− Entrada', money(d.entrada))}${line('− Pagamentos', money(pays.reduce((a, x) => a + x.amount, 0)))}<div class="row between" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)"><b>A pagar</b><b class="num" style="color:${sp.leftUs > 0 ? '#B42318' : 'var(--ok)'}">${money(sp.leftUs)}</b></div>`;
    m.querySelector('#w-pn-f').style.display = val(m, '#w-pm') === 'cartao' ? '' : 'none';
    m.querySelectorAll('.w-pay').forEach(row => { const x = pays.find(y => y.id === row.dataset.pid); x.receipts = x.receipts || []; bindReceipts(row, 'casa', x.receipts, draw); });
    const nr = m.querySelector('.w-newrc'); nr.innerHTML = receiptsHTML(newRc, { p: 'casa' }).replace('class="rc-list"', 'class="rc-list sm"'); bindReceipts(nr, 'casa', newRc, draw);
    m.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      pays = pays.filter(x => x.id !== b.dataset.rm);
      const el = m.querySelector('#w-instp'); if (Number(val(m, '#w-inst')) && Number(el.value) > 0) el.value = Number(el.value) - 1;
      draw();
    }));
  };
  m.querySelectorAll('#w-payer button').forEach(b => b.addEventListener('click', () => { payer = b.dataset.v; draw(); }));
  m.querySelectorAll('#w-gall button').forEach(b => b.addEventListener('click', () => { giftAll = b.dataset.v === '1'; if (!giftAll && !parseMoney(val(m, '#w-gamt'))) { const t = parseMoney(val(m, '#w-total')), e = parseMoney(val(m, '#w-ent')); if (t > e) m.querySelector('#w-gamt').value = round2(t - e).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); } draw(); }));
  ['#w-total', '#w-ent', '#w-inst', '#w-instp', '#w-gamt', '#w-giver'].forEach(s => m.querySelector(s).addEventListener('input', draw));
  m.querySelector('#w-entby').addEventListener('change', draw);
  m.querySelector('#w-pm').addEventListener('change', draw);
  m.querySelector('#w-padd').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#w-pv')); if (!(amount > 0)) return toast('Informe o valor pago');
    const method = val(m, '#w-pm'), cardN = method === 'cartao' ? Math.max(1, Number(val(m, '#w-pn')) || 1) : 0;
    pays.push({ id: uid(), date: val(m, '#w-pd') || todayISO(), amount, by: payer === 'presente' ? val(m, '#w-pby') : 'casal', method, cardN, receipts: newRc.splice(0) });
    const it = Number(val(m, '#w-inst')) || 0, el = m.querySelector('#w-instp'); if (method !== 'cartao' && it && (Number(el.value) || 0) < it) el.value = (Number(el.value) || 0) + 1;
    m.querySelector('#w-pv').value = ''; draw();
  });
  draw();
  m.querySelector('#w-del')?.addEventListener('click', () => confirmModal(`Excluir “${esc(wName(w))}”?`, 'Excluir', () => del('casa', 'wedding', id)));
  m.querySelector('#w-ok').addEventListener('click', () => {
    const supplier = val(m, '#w-sup').trim(), what = val(m, '#w-what').trim();
    if (!supplier && !what) return toast('Informe o fornecedor');
    const d = draft(), it = Number(val(m, '#w-inst')) || 0;
    if (payer === 'presente' && !giftAll && d.giftAmount > d.total) return toast('O presente não pode ser maior que o contratado');
    put('casa', 'wedding', { ...d, supplier, what, payments: pays.map(x => (payer === 'presente' ? x : { ...x, by: 'casal' })), paid: round2(d.entrada + pays.reduce((a, x) => a + x.amount, 0)), instTotal: it, instPaid: Math.min(Number(val(m, '#w-instp')) || 0, it || Infinity), deadline: val(m, '#w-date'), notes: val(m, '#w-notes').trim() });
    closeModal(); render();
  });
}
function openWeddingPay(id) {
  const w = getItem('casa', 'wedding', id), st = weddingStatus(w), sp = st.sp, gift = isGift(w);
  const remainingInst = w.instTotal ? Math.max(w.instTotal - (w.instPaid || 0), 0) : 0;
  let who = sp.leftUs > 0 || !gift ? 'casal' : 'presente';
  const leftOf = x => (x === 'presente' ? sp.leftGift : sp.leftUs);
  const sugg = x => (remainingInst ? round2((sp.leftUs + sp.leftGift) / remainingInst) : leftOf(x));
  const m = openModal(`${modalHead(`Pagar · ${esc(wName(w))}`)}<div class="modal-body stack">
    ${remainingInst ? `<div class="confirm-banner">Parcela ${(w.instPaid || 0) + 1} de ${w.instTotal} · faltam ${remainingInst}</div>` : ''}
    ${gift ? `<div class="seg" id="wp-who"><button type="button" data-v="casal">Nós pagamos</button><button type="button" data-v="presente">${ic('gift', 16)} ${esc(giverName(w))} pagou</button></div>` : ''}
    ${moneyField('wp-amount', sugg(who), { big: true })}
    <div class="fields"><label class="field"><span>Data do pagamento</span><input class="input" type="date" id="wp-date" value="${todayISO()}"></label>
    <label class="field"><span>Forma de pagamento</span>${methodSelect('wp-m')}</label><label class="field" id="wp-n-f"><span>Parcelas no cartão</span><input class="input" type="number" min="1" max="24" id="wp-n" value="1"></label></div>
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante</div><div class="wp-rc"></div></div>
    ${remainingInst ? `<label class="row small"><input type="checkbox" id="wp-inst" checked> Contar como 1 parcela paga</label>` : ''}
    <p class="small muted" id="wp-info"></p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wp-ok">Registrar pagamento</button></div>`, { sm: true });
  const rcs = [];
  const drawRc = () => { const b = m.querySelector('.wp-rc'); b.innerHTML = receiptsHTML(rcs, { p: 'casa' }); bindReceipts(b, 'casa', rcs, drawRc); };
  drawRc();
  m.querySelector('#wp-m').addEventListener('change', () => draw());
  const draw = () => {
    m.querySelector('#wp-n-f').style.display = val(m, '#wp-m') === 'cartao' ? '' : 'none';
    m.querySelectorAll('#wp-who button').forEach(b => b.classList.toggle('active', b.dataset.v === who));
    m.querySelector('#wp-info').textContent = `${who === 'presente' ? `Falta ${giverName(w)} pagar` : 'Falta nós pagarmos'}: ${money(leftOf(who))}. O pagamento fica só na aba Casamento e não mexe no saldo da casa.`;
  };
  m.querySelectorAll('#wp-who button').forEach(b => b.addEventListener('click', () => { who = b.dataset.v; m.querySelector('#wp-amount').value = sugg(who).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); draw(); }));
  draw();
  m.querySelector('#wp-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#wp-amount')); if (!(amount > 0)) return toast('Informe o valor');
    const addInst = m.querySelector('#wp-inst')?.checked ? 1 : 0;
    const method = val(m, '#wp-m'), cardN = method === 'cartao' ? Math.max(1, Number(val(m, '#wp-n')) || 1) : 0;
    const payments = [...(w.payments || []), { id: uid(), date: val(m, '#wp-date'), amount, by: who, method, cardN, receipts: rcs }];
    put('casa', 'wedding', { ...w, entrada: wEntrada(w), payments, paid: round2(wEntrada(w) + payments.reduce((a, x) => a + x.amount, 0)), instPaid: (w.instPaid || 0) + addInst });
    closeModal(); toast('Pagamento registrado'); render();
  });
}

/* importação de planilha (CSV ou colar do Excel/Google Planilhas) */
function parseTable(text) {
  text = text.replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const first = text.split('\n')[0];
  const delim = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; continue; }
    if (ch === '"' && cell === '') q = true;
    else if (ch === delim) { row.push(cell.trim()); cell = ''; }
    else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  row.push(cell.trim()); rows.push(row);
  return rows.filter(r => r.some(c => c));
}
function parseDateBR(s) {
  s = String(s || '').trim(); let m;
  if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Math.round((Number(s) - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  if ((m = s.match(/^(\d{1,2})[/.-](\d{4})$/))) return `${m[2]}-${pad(m[1])}-${pad(daysIn(`${m[2]}-${pad(m[1])}`))}`;
  return '';
}
function rowsToWedding(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(h => norm(String(h)));
  const looksHeader = head.some(h => /(o que|item|descri|servi|fornec|total|valor|entrada|pago|data|limite|venc|prazo|falta|contrat|a pagar|parcel)/.test(h));
  const find = (re, not = []) => head.findIndex((h, i) => re.test(h) && !not.includes(i));
  let col;
  if (looksHeader) {
    const instPaid = find(/(parcelas? pagas|pagas|qtd pag)/);
    const inst = find(/parcel/, [instPaid]);
    const left = find(/(falta|restante|saldo|a pagar|pendente)/, [instPaid, inst]);
    col = {
      what: find(/(o que|item|descri|servi|produto)/), supplier: find(/(fornec|empresa|contato|loja)/),
      total: find(/(contrat|total|valor|preco|orcamento)/, [instPaid, inst, left]), paid: find(/(ja pago|entrada|pago|sinal|adiant)/, [instPaid, inst, left]),
      left, deadline: find(/(data|limite|venc|prazo|ate)/), inst, instPaid,
    };
    if (col.what < 0) col.what = col.supplier >= 0 ? col.supplier : 0;
    rows = rows.slice(1);
  } else col = { what: 0, supplier: 1, total: 2, paid: 3, left: -1, deadline: 4, inst: -1, instPaid: -1 };
  const g = (r, i) => (i >= 0 && r[i] != null ? String(r[i]) : '');
  return rows.map(r => {
    let total = parseMoney(g(r, col.total)), paid = parseMoney(g(r, col.paid));
    const left = col.left >= 0 ? parseMoney(g(r, col.left)) : null;
    if (col.paid < 0 && left != null) paid = Math.max(total - left, 0);
    if (!total && left != null) total = paid + left;
    let instTotal = 0, instPaid = 0;
    const iv = g(r, col.inst), m = iv.match(/(\d+)\s*(?:\/|de)\s*(\d+)/);
    if (m) { instPaid = Number(m[1]); instTotal = Number(m[2]); } else if (/^\s*\d+\s*x?\s*$/i.test(iv)) instTotal = parseInt(iv);
    if (col.instPaid >= 0) instPaid = parseInt(g(r, col.instPaid)) || instPaid;
    return { what: g(r, col.what).trim(), supplier: g(r, col.supplier).trim(), total, paid, entrada: paid, payer: 'casal', deadline: parseDateBR(g(r, col.deadline)), instTotal, instPaid: Math.min(instPaid, instTotal || instPaid), payments: [] };
  }).filter(w => (w.what || w.supplier) && (w.total > 0 || w.paid > 0));
}
/* leitor de .xlsx sem bibliotecas: zip + DecompressionStream + XML */
async function unzipEntries(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('não é um arquivo zip');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const out = {}, dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    out[name] = async () => {
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = u8.slice(start, start + csize);
      if (method === 0) return dec.decode(data);
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    };
    p += 46 + nlen + elen + clen;
  }
  return out;
}
async function readXlsx(file) {
  const z = await unzipEntries(await file.arrayBuffer());
  const xml = async n => z[n] ? new DOMParser().parseFromString(await z[n](), 'application/xml') : null;
  const all = (doc, tag) => doc ? [...doc.getElementsByTagNameNS('*', tag)] : [];
  const shared = all(await xml('xl/sharedStrings.xml'), 'si').map(si => all(si, 't').map(t => t.textContent).join(''));
  let sheet = 'xl/worksheets/sheet1.xml';
  try {
    const wb = await xml('xl/workbook.xml'), rels = await xml('xl/_rels/workbook.xml.rels');
    const first = all(wb, 'sheet')[0], rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rel = all(rels, 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) { const t = rel.getAttribute('Target').replace(/^\/?(xl\/)?/, ''); if (z['xl/' + t]) sheet = 'xl/' + t; }
  } catch (e) { /* usa sheet1 */ }
  if (!z[sheet]) sheet = Object.keys(z).filter(k => /^xl\/worksheets\/sheet\d*\.xml$/.test(k)).sort()[0];
  if (!sheet) throw new Error('planilha vazia');
  const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const rows = [];
  for (const r of all(await xml(sheet), 'row')) {
    const row = [];
    all(r, 'c').forEach((c, i) => {
      const t = c.getAttribute('t'), ref = c.getAttribute('r'), v = all(c, 'v')[0]?.textContent ?? '';
      let val;
      if (t === 's') val = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') val = all(c, 't').map(x => x.textContent).join('');
      else if (t === 'b') val = v === '1' ? 'Sim' : 'Não';
      else if (t === 'str' || t === 'e') val = v;
      else val = v === '' ? '' : String(Math.round(Number(v) * 100) / 100).replace('.', ',');
      row[ref ? colIdx(ref) : i] = val;
    });
    const clean = Array.from(row, x => (x ?? '').replace(/[\t\r\n]+/g, ' ').trim());
    if (clean.some(Boolean)) rows.push(clean);
  }
  return rows;
}
function openWeddingImport() {
  let parsed = [];
  const m = openModal(`${modalHead('Importar planilha do casamento')}<div class="modal-body stack">
    <p class="small muted">Envie o PDF com os fornecedores, ou, no Excel ou no Google Planilhas, Envie a planilha do Excel (.xlsx), o PDF dos fornecedores ou um .csv. Também dá para copiar as células e colar abaixo. As colunas são reconhecidas pelo nome: <b>Fornecedor, Descrição, Contratado, Entrada/Já pago, A pagar, Parcelas (ex.: 3/10), Data limite</b>.</p>
    <div class="row wrap"><label class="btn sm">${ic('file-spreadsheet', 18)} Planilha Excel (.xlsx)<input type="file" id="wi-xlsx" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label><label class="btn sm line">${ic('file-up', 18)} Importar PDF<input type="file" id="wi-pdf" accept="application/pdf,.pdf" hidden></label><label class="btn sm line">${ic('file-text', 18)} Arquivo CSV<input type="file" id="wi-file" accept=".csv,.tsv,.txt,text/csv" hidden></label></div>
    <textarea class="input" id="wi-text" rows="7" placeholder="O que é;Fornecedor;Valor total;Entrada;Data limite&#10;Buffet;Sabor & Arte;25.000,00;5.000,00;10/05/2027"></textarea>
    <div id="wi-prev" class="small"></div></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wi-ok" disabled>Importar</button></div>`);
  const prev = () => {
    parsed = rowsToWedding(parseTable(val(m, '#wi-text')));
    m.querySelector('#wi-ok').disabled = !parsed.length;
    m.querySelector('#wi-ok').textContent = parsed.length ? `Importar ${parsed.length} item(ns)` : 'Importar';
    m.querySelector('#wi-prev').innerHTML = parsed.length ? `<table class="simple"><tr><th>Fornecedor</th><th>Descrição</th><th>Contratado</th><th>Já pago</th><th>Parcelas</th><th>Data</th></tr>${parsed.slice(0, 8).map(w => `<tr><td>${esc(w.supplier || w.what)}</td><td>${esc(w.supplier ? w.what : '')}</td><td class="num">${money(w.total)}</td><td class="num">${money(w.paid)}</td><td>${w.instTotal ? `${w.instPaid}/${w.instTotal}` : '—'}</td><td>${w.deadline ? dateBR(w.deadline) : '—'}</td></tr>`).join('')}</table>${parsed.length > 8 ? `<div class="muted">e mais ${parsed.length - 8}…</div>` : ''}` : (val(m, '#wi-text').trim() ? '<span class="neg">Não encontrei itens com valor. Confira se há uma coluna com o valor total.</span>' : '');
  };
  m.querySelector('#wi-text').addEventListener('input', prev);
  m.querySelector('#wi-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (/\.xlsx$/i.test(f.name)) return loadXlsx(f);
    if (/\.xls$/i.test(f.name)) { toast('Arquivo .xls antigo: salve como .xlsx no Excel e envie de novo.'); return; }
    m.querySelector('#wi-text').value = await f.text(); prev();
  });
  const loadXlsx = async f => {
    m.querySelector('#wi-prev').innerHTML = '<span class="muted">Lendo a planilha…</span>';
    try {
      const rows = await readXlsx(f);
      const dc = (rows[0] || []).map(h => norm(String(h))).findIndex(h => /(data|limite|venc|prazo)/.test(h));
      if (dc >= 0) rows.slice(1).forEach(r => { if (/^\d{5}(,\d+)?$/.test(r[dc] || '')) r[dc] = dateBR(parseDateBR(r[dc].replace(',', '.'))); });
      m.querySelector('#wi-text').value = rows.map(r => r.join('\t')).join('\n'); prev();
      if (parsed.length) toast('Planilha lida. Confira a prévia.');
    } catch (err) { console.warn(err); m.querySelector('#wi-prev').innerHTML = '<span class="neg">Não consegui abrir esta planilha. Confira se é um arquivo .xlsx.</span>'; }
  };
  m.querySelector('#wi-xlsx').addEventListener('change', e => { const f = e.target.files[0]; if (f) loadXlsx(f); });
  m.querySelector('#wi-pdf').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    m.querySelector('#wi-prev').innerHTML = '<span class="muted">Lendo o PDF…</span>';
    try {
      const tsv = linesToWeddingTSV(await pdfLines(f));
      if (!tsv) { m.querySelector('#wi-prev').innerHTML = '<span class="neg">Não encontrei fornecedores com valores neste PDF. Se for um PDF escaneado (foto), copie os dados para uma planilha.</span>'; return; }
      m.querySelector('#wi-text').value = tsv; prev();
      toast('PDF lido. Confira a prévia e ajuste o texto se precisar.');
    } catch (err) { console.warn(err); m.querySelector('#wi-prev').innerHTML = '<span class="neg">Não consegui abrir este PDF.</span>'; }
  });
  m.querySelector('#wi-ok').addEventListener('click', () => { parsed.forEach(w => put('casa', 'wedding', { ...w })); closeModal(); toast(`${parsed.length} item(ns) importado(s)`); render(); });
}

/* =================== lojas personalizadas =================== */
function openSub(html) {
  let root = $('#sub-root'); if (!root) { root = document.createElement('div'); root.id = 'sub-root'; document.body.appendChild(root); }
  root.innerHTML = `<div class="overlay" style="z-index:70"><div class="modal sm">${html}</div></div>`;
  const close = () => { root.innerHTML = ''; };
  root.querySelector('.overlay').addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) close(); });
  return { m: root.querySelector('.modal'), close };
}
function resizeImage(file, size = 96) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
      const s = Math.min(img.width, img.height), sx = (img.width - s) / 2, sy = (img.height - s) / 2;
      ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = reject; img.src = url;
  });
}
function openNewStore(onDone, existing) {
  const st = existing || { name: '', logo: '', color: '#5B8DEF' };
  let logo = st.logo || '';
  const COLORS = ['#5B8DEF', '#E8505B', '#3DB46D', '#F28C38', '#9B6CD6', '#2BB0B8', '#E86FA8', '#2F3033'];
  const { m, close } = openSub(`<div class="modal-head"><h3>${existing ? 'Editar loja' : 'Criar nova loja'}</h3><button class="icon-btn" id="ns-x">${ic('x')}</button></div><div class="modal-body stack">
    <label class="field"><span>Nome da loja</span><input class="input" id="ns-name" value="${esc(st.name)}" placeholder="Ex.: Leroy Merlin"></label>
    <div class="row"><span class="logo" id="ns-prev" style="width:56px;height:56px;border-radius:16px"></span>
      <label class="btn sm line">${ic('camera')} Enviar logo<input type="file" id="ns-file" accept="image/*" hidden></label>
      <button class="btn sm line" id="ns-clear" type="button">Sem imagem</button></div>
    <div><div class="small muted" style="margin-bottom:6px">Cor (quando não tiver imagem)</div><div class="chips" id="ns-colors">${COLORS.map(c => `<button type="button" class="chip" data-c="${c}" style="width:30px;height:30px;padding:0;background:${c};${c === st.color ? 'outline:3px solid var(--c-300)' : ''}"></button>`).join('')}</div></div></div>
    <div class="modal-foot">${existing ? '<button class="btn danger" id="ns-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" id="ns-cancel">Cancelar</button><button class="btn" id="ns-ok">Salvar loja</button></div>`);
  let color = st.color;
  const draw = () => { const p = m.querySelector('#ns-prev'), n = val(m, '#ns-name').trim(); p.style.background = logo ? '#fff' : color; p.innerHTML = logo ? `<img src="${logo}" style="width:100%;height:100%;object-fit:cover">` : esc((n[0] || '?').toUpperCase()); };
  draw();
  m.querySelector('#ns-name').addEventListener('input', draw);
  m.querySelector('#ns-colors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; $$('#ns-colors .chip').forEach(x => (x.style.outline = x === b ? '3px solid var(--c-300)' : '')); draw(); });
  m.querySelector('#ns-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { logo = await resizeImage(f); draw(); } catch { toast('Não consegui abrir essa imagem'); } });
  m.querySelector('#ns-clear').addEventListener('click', () => { logo = ''; draw(); });
  m.querySelector('#ns-x').addEventListener('click', close); m.querySelector('#ns-cancel').addEventListener('click', close);
  m.querySelector('#ns-del')?.addEventListener('click', () => { del('casa', 'stores', st.id); close(); toast('Loja excluída'); onDone && onDone(null); });
  m.querySelector('#ns-ok').addEventListener('click', () => {
    const name = val(m, '#ns-name').trim(); if (!name) return toast('Digite o nome da loja');
    const item = put('casa', 'stores', { ...st, id: st.id || 'u_' + uid(), name, logo, color, custom: true, words: [name.toLowerCase()] });
    close(); toast('Loja salva'); onDone && onDone(item);
  });
}

Object.assign(ACTIONS, {
  'inv-import': d => openInvoiceImport(d.id),
  'freela-new': () => { UI.view = 'freela'; render(); },
  'freela-edit': d => openFreela(UI.profile, d.id),
  'freela-rate': () => openFreelaRate(UI.profile),
  'freela-office': d => openFreelaOffice(UI.profile, d.id),
  'freela-proj': d => openFreelaProject(UI.profile, d.id, d.office),
  'freela-receive': d => openFreela(UI.profile, null, d.id),
  'all-tx': () => { UI.allTx = !UI.allTx; render(); },
  'src-new': () => openSource(UI.profile),
  'src-edit': d => openSource(UI.profile, d.src),
  'src-add': d => { if (d.src === 'freela') { UI.view = 'freela'; return render(); } const src = incomeSources(UI.profile).find(s => s.id === d.src); openTxForm({ type: 'receita', source: d.src, category: d.src === 'freela' ? 'freela' : 'outros_r', desc: src?.id === 'freela' ? '' : src?.name, proportional: src?.proportional !== false }); },
  'wed-edit': d => openWedding(d.id),
  'wed-pay': d => openWeddingPay(d.id),
  'wed-import': () => openWeddingImport(),
  'f-newstore': () => openNewStore(st => { if (st && F) { F.store = st.id; drawTxForm(); } }),
  'store-edit': d => openNewStore(() => render(), getItem('casa', 'stores', d.id)),
  'store-new': () => openNewStore(() => render()),
});

/* =================== categorias próprias =================== */
function openCategory(profile, existing, onDone) {
  const c = existing || { name: '', icon: 'tag', color: CAT_COLOR_CHOICES[5] };
  let icon = c.icon, color = c.color;
  const { m, close } = openSub(`<div class="modal-head"><h3>${existing ? 'Editar categoria' : 'Nova categoria'}</h3><button class="icon-btn" id="nc-x">${ic('x')}</button></div><div class="modal-body stack">
    <div class="row"><span class="cat-ic" id="nc-prev" style="width:52px;height:52px;border-radius:16px"></span><label class="field grow"><span>Nome</span><input class="input" id="nc-name" value="${esc(c.name)}" placeholder="Ex.: Academia"></label></div>
    <div><div class="small muted" style="font-weight:600;margin-bottom:8px">Ícone</div><div class="icon-grid" id="nc-icons">${CAT_ICON_CHOICES.map(i => `<button type="button" data-i="${i}" class="${i === icon ? 'active' : ''}">${ic(i, 20)}</button>`).join('')}</div></div>
    <div><div class="small muted" style="font-weight:600;margin-bottom:8px">Cor de fundo</div><div class="color-row" id="nc-colors">${CAT_COLOR_CHOICES.map(k => `<button type="button" data-c="${k}" class="${k === color ? 'active' : ''}" style="background:${k}"></button>`).join('')}</div></div>
    <p class="small muted">${profile === 'casa' ? 'Fica disponível na Nossa Casa.' : `Fica só no perfil de ${PROFILES[profile].name}.`}</p></div>
    <div class="modal-foot">${existing ? `<button class="btn danger" id="nc-del" style="margin-right:auto">Excluir</button>` : ''}<button class="btn line" id="nc-cancel">Cancelar</button><button class="btn" id="nc-ok">Salvar</button></div>`);
  const draw = () => { const p = m.querySelector('#nc-prev'); p.style.background = color + '33'; p.innerHTML = ic(icon, 24); };
  draw();
  m.querySelector('#nc-icons').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; icon = b.dataset.i; $$('#nc-icons button').forEach(x => x.classList.toggle('active', x === b)); draw(); });
  m.querySelector('#nc-colors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; $$('#nc-colors button').forEach(x => x.classList.toggle('active', x === b)); draw(); });
  m.querySelector('#nc-x').addEventListener('click', close); m.querySelector('#nc-cancel').addEventListener('click', close);
  m.querySelector('#nc-del')?.addEventListener('click', () => { del(profile, 'cats', c.id); close(); toast('Categoria excluída. Os lançamentos dela continuam no extrato.'); onDone && onDone(null); });
  m.querySelector('#nc-ok').addEventListener('click', () => {
    const name = val(m, '#nc-name').trim(); if (!name) return toast('Dê um nome para a categoria');
    const item = put(profile, 'cats', { ...c, id: c.id || 'c_' + uid(), name, icon, color });
    close(); toast('Categoria salva'); onDone && onDone(item);
  });
}
function categoriesCardHTML(p) {
  const list = all(p, 'cats');
  return `<div class="card"><div class="card-title"><h3>Minhas categorias</h3><button class="btn sm ghost" data-act="cat-new">+ Nova categoria</button></div>
    ${list.length ? `<div class="chips">${list.map(c => `<button class="chip" data-act="cat-edit" data-id="${c.id}"><span class="cat-ic" style="width:24px;height:24px;border-radius:8px;background:${c.color}33">${ic(c.icon, 15)}</span>${esc(c.name)}</button>`).join('')}</div>`
      : `<p class="small muted">Crie categorias com ícone e cor para ${p === 'casa' ? 'a casa' : 'o seu perfil'}.</p>`}</div>`;
}

/* =================== PDF do casamento =================== */
let PDFJS = null;
async function loadPdfJs() {
  if (PDFJS) return PDFJS;
  PDFJS = await import(new URL('vendor/pdfjs/pdf.min.mjs', location.href).href);
  PDFJS.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
  return PDFJS;
}
async function pdfLines(file) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), tc = await page.getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      let r = rows.find(r => Math.abs(r.y - y) < 3);
      if (!r) { r = { y, items: [] }; rows.push(r); }
      r.items.push({ x, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y).forEach(r => lines.push(r.items.sort((a, b) => a.x - b.x).map(i => i.s.trim()).join('  ')));
  }
  return lines;
}
const MONEY_RE = /(?:R\$\s*)?-?\d{1,3}(?:\.\d{3})*,\d{2}|R\$\s*-?\d+(?:,\d{1,2})?/g;
const DATE_RE = /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
function linesToWeddingTSV(lines) {
  let order = null;
  const out = [['O que é', 'Fornecedor', 'Valor total', 'Pago', 'Data limite'].join('\t')];
  for (const raw of lines) {
    const ln = norm(raw);
    const money = raw.match(MONEY_RE) || [];
    if (!money.length) {
      // cabeçalho: descobre a ordem das colunas de valor
      const keys = [['total', /(total|valor|contrato|orcamento)/], ['paid', /(pago|paga|entrada|sinal|quitad|adiant)/], ['left', /(falta|restante|saldo|a pagar|pendente)/]]
        .map(([k, re]) => ({ k, i: ln.search(re) })).filter(o => o.i >= 0).sort((a, b) => a.i - b.i).map(o => o.k);
      if (keys.length >= 2) order = keys;
      continue;
    }
    let text = raw.replace(MONEY_RE, ' ').replace(DATE_RE, ' ').replace(/\s{2,}/g, '  ').replace(/^[\s\-–|:;.]+|[\s\-–|:;.]+$/g, '').trim();
    if (!text || /^(total|subtotal|soma|saldo geral)/i.test(norm(text))) continue;
    const vals = money.map(parseMoney);
    let total = 0, paid = 0, left = 0;
    if (order && order.length >= vals.length) { order.slice(0, vals.length).forEach((k, i) => { if (k === 'total') total = vals[i]; if (k === 'paid') paid = vals[i]; if (k === 'left') left = vals[i]; }); }
    else if (vals.length >= 3) { [total, paid, left] = vals; if (Math.abs(paid + left - total) > 1) { const s = [...vals].sort((a, b) => b - a); total = s[0]; paid = s[1]; left = total - paid; } }
    else if (vals.length === 2) { [paid, left] = vals; }
    else { total = vals[0]; }
    if (!total) total = paid + left;
    if (!paid && left && total) paid = Math.max(total - left, 0);
    const parts = text.split(/\s{2,}|\s[-–|]\s/).map(t => t.trim()).filter(Boolean);
    const what = parts[0], supplier = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
    const d = raw.match(DATE_RE);
    const fmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    out.push([what, supplier, fmt(round2(total)), fmt(round2(paid)), d ? d[0] : ''].join('\t'));
  }
  return out.length > 1 ? out.join('\n') : '';
}

Object.assign(ACTIONS, {
  'f-newcat': () => openCategory(F.profile, null, c => { if (c && F) { F.category = c.id; drawTxForm(); } }),
  'cat-new': () => openCategory(UI.profile, null, () => render()),
  'cat-edit': d => openCategory(UI.profile, getItem(UI.profile, 'cats', d.id), () => render()),
});

/* =================== fatura do cartão em PDF =================== */
const MES_ABBR = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const INV_SKIP = /(pagamento (recebido|efetuado)|pagamento de fatura|pagto|saldo|total|limite|credito de|estorno|encargos? de|juros de mora|vencimento|fatura anterior|resumo|minimo)/;
function parseInvoiceLines(lines, invYm) {
  const [iy, im] = invYm.split('-').map(Number), out = [];
  for (const raw of lines) {
    let s = raw.replace(/\s+/g, ' ').trim(), day, mon, year;
    let m = s.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*(\d{2,4}))?\b/);
    if (m) { day = +m[1]; mon = +m[2]; year = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null; }
    else if ((m = norm(s).match(/^(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?:\s*(?:de\s+)?(\d{4}))?\b/))) { day = +m[1]; mon = MES_ABBR[m[2]]; year = m[3] ? +m[3] : null; }
    if (!m || !(day >= 1 && day <= 31 && mon >= 1 && mon <= 12)) continue;
    let rest = s.slice(m[0].length);
    const monies = [...rest.matchAll(/(-\s*)?(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})(\s*-)?/g)];
    if (!monies.length) continue;
    const last = monies[monies.length - 1];
    if (last[1] || last[3]) continue; // crédito / estorno
    const amount = parseMoney(last[2]); if (!(amount > 0)) continue;
    rest = rest.slice(0, last.index) + rest.slice(last.index + last[0].length);
    rest = rest.replace(/R\$\s*$/, '').replace(/\b(US\$|USD)\s*[\d.,]+/g, '');
    let k = 0, n = 0;
    const pm = rest.match(/(?:parc(?:ela)?\.?\s*)?\b(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i);
    if (pm && +pm[1] >= 1 && +pm[2] >= 2 && +pm[1] <= +pm[2] && +pm[2] <= 48) { k = +pm[1]; n = +pm[2]; rest = rest.replace(pm[0], ' '); }
    const desc = rest.replace(/\s+-\s*$/, '').replace(/\s{2,}/g, ' ').trim();
    if (!desc || INV_SKIP.test(norm(desc))) continue;
    if (!year) year = mon > im ? iy - 1 : iy;
    out.push({ date: `${year}-${pad(mon)}-${pad(Math.min(day, daysIn(`${year}-${pad(mon)}`)))}`, desc, amount, k, n });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.desc.localeCompare(b.desc));
}
const invKey = (desc, amount, n) => `${norm(desc).replace(/[^a-z0-9]/g, '')}|${round2(amount)}|${n || 1}`;
function openInvoiceImport(cardId) {
  const card = cardById(cardId), p = card.owner;
  const cats = [...expCats(p), { id: 'outros', name: 'Outros (classificar depois)' }], fallback = 'outros';
  let rows = [], ym = UI.month;
  const m = openModal(`${modalHead(`Importar fatura · ${esc(card.name)}`)}<div class="modal-body stack">
    <p class="small muted">Escolha o mês da fatura e envie o PDF do banco. As compras aparecem por data; confira as categorias antes de importar. Compras parceladas (ex.: 03/10) são lançadas nesta fatura e nas próximas, até a última parcela. Pagamentos e estornos ficam de fora.</p>
    <div class="row wrap" style="gap:10px;align-items:flex-end"><label class="field"><span>Fatura de</span><input class="input" type="month" id="iv-ym" value="${ym}"></label><label class="btn sm">${ic('file-up', 18)} Escolher PDF da fatura<input type="file" id="iv-pdf" accept="application/pdf,.pdf" hidden></label></div>
    <div id="iv-prev" class="small"></div></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="iv-ok" disabled>Importar</button></div>`);
  const existing = () => all(p, 'tx').filter(t => t.payment === cardId && t.importKey);
  const draw = () => {
    const sel = rows.filter(r => r.on), future = sum(sel, r => (r.n ? r.n - r.k : 0));
    m.querySelector('#iv-ok').disabled = !sel.length;
    m.querySelector('#iv-ok').textContent = sel.length ? `Importar ${sel.length} compra(s)${future ? ` + ${future} parcela(s) futuras` : ''}` : 'Importar';
    m.querySelector('#iv-prev').innerHTML = rows.length ? `<div class="row between" style="margin-bottom:6px"><b>${rows.length} compra(s) · ${money(sum(rows, r => r.amount))}</b><span class="muted">Selecionadas: ${money(sum(sel, r => r.amount))}</span></div>
      <div class="stack" style="gap:0;max-height:52vh;overflow:auto">${rows.map((r, i) => `<div class="row" style="gap:8px;padding:7px 0;border-bottom:1px solid var(--line);${r.on ? '' : 'opacity:.5'}">
        <input type="checkbox" data-i="${i}" class="iv-on" ${r.on ? 'checked' : ''}>
        <span style="width:44px" class="muted">${dateBR(r.date).slice(0, 5)}</span>
        <span class="grow ellipsis"><b>${esc(r.desc)}</b>${r.n ? ` <span class="pill pend">${r.k}/${r.n}</span>` : ''}${r.dup ? ' <span class="muted">· já lançada</span>' : ''}</span>
        <select class="input" data-i="${i}" style="width:auto;padding:6px 8px;font-size:.85rem">${cats.map(c => `<option value="${c.id}" ${c.id === r.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <b class="num" style="min-width:86px;text-align:right">${money(r.amount)}</b></div>`).join('')}</div>` : '';
    m.querySelectorAll('.iv-on').forEach(el => el.addEventListener('change', () => { rows[+el.dataset.i].on = el.checked; draw(); }));
    m.querySelectorAll('select[data-i]').forEach(el => el.addEventListener('change', () => { rows[+el.dataset.i].category = el.value; }));
  };
  const parse = lines => {
    ym = val(m, '#iv-ym') || UI.month;
    const ex = existing();
    rows = parseInvoiceLines(lines, ym).map(r => {
      const g = parseVoice(r.desc, p), key = invKey(r.desc, r.amount, r.n);
      const dup = ex.some(t => t.importKey === key && t.invoice === ym && (!r.n || t.inst?.k === r.k));
      return { ...r, key, dup, on: !dup, category: g.category !== 'manutencao' && cats.some(c => c.id === g.category) ? g.category : fallback, store: g.store || '' };
    });
    if (!rows.length) m.querySelector('#iv-prev').innerHTML = '<span class="neg">Não encontrei compras neste PDF. Se for uma fatura escaneada (foto), lance as compras pelo botão +.</span>';
    else draw();
  };
  let lastLines = null;
  m.querySelector('#iv-ym').addEventListener('change', () => { if (lastLines) parse(lastLines); });
  m.querySelector('#iv-pdf').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    m.querySelector('#iv-prev').innerHTML = '<span class="muted">Lendo a fatura…</span>';
    try { lastLines = await pdfLines(f); parse(lastLines); }
    catch (err) { console.warn(err); m.querySelector('#iv-prev').innerHTML = '<span class="neg">Não consegui abrir este PDF. Se ele tiver senha, salve uma cópia sem senha e tente de novo.</span>'; }
  });
  m.querySelector('#iv-ok').addEventListener('click', () => {
    let count = 0;
    rows.filter(r => r.on).forEach(r => {
      const base = { type: 'despesa', category: r.category, desc: r.desc, store: r.store, payment: cardId, by: UI.profile, importKey: r.key, sub: r.category === 'alimentacao' ? 'Supermercado' : undefined };
      if (!r.n) { put(p, 'tx', { ...base, id: uid(), amount: r.amount, date: r.date, invoice: ym, inst: null }); count++; return; }
      const group = uid();
      for (let j = r.k; j <= r.n; j++) {
        put(p, 'tx', { ...base, id: uid(), amount: r.amount, date: addMonthsToDate(r.date, j - r.k), invoice: addMonths(ym, j - r.k), inst: { k: j, n: r.n, group } });
        count++;
      }
    });
    closeModal(); toast(`${count} lançamento(s) importado(s)`); render();
  });
}
