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
/* Escritório (dados e responsáveis) > projeto (início e fim) > lançamentos de horas (pago ou a pagar).
   Cada lançamento pago gera uma receita no extrato (entra na renda do mês). */
const freelaJobs = p => all(p, 'tx').filter(t => t.type === 'receita' && t.source === 'freela');
const myRate = p => Number(kvGet(p, 'freelaRate', 0)) || 0;
const fOffices = p => all(p, 'freela').filter(x => x.kind === 'office');
const fProjects = p => all(p, 'freela').filter(x => x.kind === 'project');
const fEntries = p => all(p, 'freela').filter(x => x.kind === 'entry');
function parseHMS(v) {
  v = String(v || '').trim().toLowerCase(); if (!v) return 0;
  let m = v.match(/^(\d+)\s*:\s*(\d{1,2})(?:\s*:\s*(\d{1,2}))?$/);
  if (m) return (+m[1]) + (+m[2]) / 60 + (+(m[3] || 0)) / 3600;
  m = v.match(/^(\d+)\s*h\s*(?:(\d{1,2})\s*(?:m|min)?)?\s*(?:(\d{1,2})\s*s)?$/);
  if (m) return (+m[1]) + (+(m[2] || 0)) / 60 + (+(m[3] || 0)) / 3600;
  const n = Number(v.replace(',', '.')); return isNaN(n) ? 0 : n;
}
function fmtHMS(h) {
  const t = Math.round((h || 0) * 3600), hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
  return `${hh}:${pad(mm)}:${pad(ss)}`;
}
const fmtHours = h => fmtHMS(h);
const entryOwed = e => Math.max(round2((e.value || 0) - (e.paid || 0)), 0);
/* projetos da versão anterior (horas e valor no próprio projeto) viram um lançamento */
function migrateFreela(p) {
  fProjects(p).filter(x => !x.v3).forEach(x => {
    const recs = freelaJobs(p).filter(t => t.projectId === x.id);
    const value = x.value != null && x.value !== '' ? Number(x.value) : round2((x.hours || 0) * (x.rate || 0));
    if (value > 0 || x.hours > 0) {
      const e = put(p, 'freela', { kind: 'entry', projectId: x.id, date: x.date || todayISO(), hours: x.hours || 0, rate: x.rate || 0, value, paid: Math.min(sum(recs, t => t.amount), value) });
      recs.forEach(t => put(p, 'tx', { ...t, entryId: e.id }));
    }
    put(p, 'freela', { ...x, v3: true, start: x.start || x.date || '', end: x.end || '' });
  });
}
function officeList(p) {
  const offs = fOffices(p).map(o => ({ ...o }));
  freelaJobs(p).forEach(t => { const n = (t.office || '').trim(); if (n && !t.projectId && !offs.some(o => norm(o.name) === norm(n))) offs.push({ id: 'legacy:' + n, name: n, kind: 'office', legacy: true }); });
  const ym = UI.month;
  return offs.map(o => {
    const projects = fProjects(p).filter(x => x.officeId === o.id).map(x => {
      const entries = fEntries(p).filter(e => e.projectId === x.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      return { ...x, entries, hours: sum(entries, e => e.hours || 0), value: sum(entries, e => e.value || 0), paid: sum(entries, e => e.paid || 0), owed: sum(entries, entryOwed) };
    }).sort((a, b) => b.owed - a.owed || (b.start || '').localeCompare(a.start || ''));
    const loose = freelaJobs(p).filter(t => !t.projectId && !t.entryId && norm((t.office || '').trim()) === norm(o.name));
    const allE = projects.flatMap(x => x.entries);
    return { ...o, projects, loose, owed: sum(projects, x => x.owed), paid: sum(projects, x => x.paid) + sum(loose, t => t.amount), hours: sum(projects, x => x.hours), monthHours: sum(allE.filter(e => (e.date || '').startsWith(ym)), e => e.hours || 0) };
  }).sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
}
function ensureOffice(p, id) { return String(id).startsWith('legacy:') ? put(p, 'freela', { kind: 'office', name: id.slice(7), people: [] }).id : id; }
const RED_F = '#B42318';
const fStat = (icon, top, sub2, v, color, sub, big) => `<div class="card ${big ? 'hero' : 'stat'}"><div class="label">${big ? ic(icon) : `<span class="dot-ic">${ic(icon)}</span>`}<span class="wl"><b>${top}</b><span>${sub2}</span></span></div><div class="${big ? 'big' : 'val'} num" ${color ? `style="color:${color}"` : ''}>${v}</div><div class="${big ? 'small' : 'sub'}" ${big ? 'style="opacity:.92;margin-top:10px"' : ''}>${sub}</div></div>`;
function entryTable(p, x) {
  return `<div class="fe-row head"><span>Data</span><span>Horas</span><span>Valor total</span><span>A pagar</span><span>Pago</span></div>
    ${x.entries.map(e => `<div class="fe-row" data-act="fe-edit" data-id="${e.id}"><span>${dateBR(e.date)}</span><span class="num">${fmtHMS(e.hours)}</span><span class="num">${money(e.value)}</span><b class="num" style="color:${entryOwed(e) ? RED_F : 'var(--ink-3)'}">${money(entryOwed(e))}</b><b class="num" style="color:${e.paid ? 'var(--ok)' : 'var(--ink-3)'}">${money(e.paid || 0)}</b></div>`).join('') || '<div class="small muted" style="padding:8px 0">Nenhuma hora lançada neste projeto.</div>'}
    ${x.entries.length ? `<div class="fe-row foot"><span>Total</span><span class="num">${fmtHMS(x.hours)}</span><span class="num">${money(x.value)}</span><b class="num" style="color:${x.owed ? RED_F : 'var(--ink-3)'}">${money(x.owed)}</b><b class="num pos">${money(x.paid)}</b></div>` : ''}`;
}
VIEWS.freela = () => {
  const p = UI.profile, ym = UI.month, mon = MONTHS[Number(ym.slice(5)) - 1];
  migrateFreela(p);
  const offices = officeList(p), entries = fEntries(p);
  const o = UI.fo ? offices.find(x => x.id === UI.fo) : null;
  if (UI.fo && !o) UI.fo = null;
  const monthHours = sum(entries.filter(e => (e.date || '').startsWith(ym)), e => e.hours || 0);
  const paidMonth = sum(freelaJobs(p).filter(t => txMonth(t) === ym), t => t.amount);
  const owed = sum(offices, x => x.owed);
  if (!o) return `<div class="grid g3">
    ${fStat('clock', 'Horas trabalhadas', mon, fmtHMS(monthHours), '', `${entries.filter(e => (e.date || '').startsWith(ym)).length} lançamento(s) no mês`, true)}
    ${fStat('check', 'Pago', `em ${mon}`, money(paidMonth), 'var(--ok)', `Total recebido: ${money(sum(freelaJobs(p), t => t.amount))}`)}
    ${fStat('hourglass', 'A pagar', 'os escritórios te devem', money(owed), RED_F, `${offices.filter(x => x.owed > 0).length} escritório(s) com valor em aberto`)}
  </div>
  <div class="section row between wrap" style="gap:10px"><div><h3 style="margin:0">Escritórios</h3><div class="small muted">Valor da hora padrão: <b>${myRate(p) ? money(myRate(p)) : 'não definido'}</b> · <a href="#" data-act="freela-rate">alterar</a></div></div><div class="row wrap" style="gap:8px"><button class="btn sm line" data-act="freela-office">+ Novo escritório</button><button class="btn sm" data-act="fe-new">+ Lançar horas</button></div></div>
  ${offices.length ? `<div class="grid g2">${offices.map(x => `<div class="card fo-card" data-act="fo-open" data-id="${esc(x.id)}" style="cursor:pointer">
    <div class="row between"><h3 class="row" style="gap:8px;margin:0">${ic('building-2', 20)} ${esc(x.name)}</h3>${ic('chevron-right', 18)}</div>
    ${(x.people || []).filter(Boolean).length ? `<div class="small muted" style="margin-top:4px">${x.people.filter(Boolean).map(esc).join(' · ')}</div>` : ''}
    <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:12px">
      <div><div class="tiny-lbl">Horas em ${mon}</div><b class="num">${fmtHMS(x.monthHours)}</b></div>
      <div><div class="tiny-lbl">Pago</div><b class="num pos">${money(x.paid)}</b></div>
      <div><div class="tiny-lbl">A pagar</div><b class="num" style="color:${x.owed ? RED_F : 'var(--ink-3)'}">${money(x.owed)}</b></div></div>
    <div class="small muted" style="margin-top:8px">${x.projects.length} projeto(s)</div></div>`).join('')}</div>`
  : `<div class="card empty"><div class="e-ic">${ic('building-2')}</div>Cadastre os escritórios para quem você faz freela.<br><span class="small">Depois crie os projetos de cada um e lance as horas trabalhadas.</span></div>`}`;
  // página do escritório
  return `<div class="row" style="gap:8px;margin-bottom:12px"><button class="btn sm line" data-act="fo-back">${ic('chevron-left', 16)} Escritórios</button></div>
  <div class="card"><div class="card-title"><div><h3 class="row" style="gap:8px;margin:0">${ic('building-2', 22)} ${esc(o.name)}</h3>
      <div class="small" style="margin-top:8px;line-height:1.7">${(o.people || []).filter(Boolean).map(n => `${ic('user', 14)} ${esc(n)} <span class="muted">· responsável</span>`).join('<br>')}${o.email ? `<br>${ic('share-2', 14)} <a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : ''}${o.phone ? `<br>${ic('phone', 14)} <a href="tel:${esc(o.phone.replace(/\D/g, ''))}">${esc(o.phone)}</a>` : ''}</div></div>
    ${o.legacy ? '' : `<button class="btn sm line" data-act="freela-office" data-id="${o.id}">${ic('pencil', 16)} Editar dados</button>`}</div>
    <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:10px;margin-top:8px">
      <div class="mini-stat"><div class="tiny-lbl">Horas em ${mon}</div><b class="num">${fmtHMS(o.monthHours)}</b></div>
      <div class="mini-stat"><div class="tiny-lbl">Pago</div><b class="num pos">${money(o.paid)}</b></div>
      <div class="mini-stat"><div class="tiny-lbl">A pagar</div><b class="num" style="color:${o.owed ? RED_F : 'var(--ink-3)'}">${money(o.owed)}</b></div></div></div>
  <div class="section row between"><h3 style="margin:0">Projetos</h3><button class="btn sm" data-act="freela-proj" data-office="${esc(o.id)}">+ Novo projeto</button></div>
  ${o.projects.map(x => `<div class="card section">
    <div class="card-title"><div><h3 style="margin:0">${esc(x.name)}</h3><div class="small muted">${x.start ? `Início ${dateBR(x.start)}` : 'Sem data de início'} · ${x.end ? `Fim ${dateBR(x.end)}` : 'em andamento'}${x.rate ? ` · hora ${money(x.rate)}` : ''}</div></div>
      <div class="row wrap" style="gap:6px"><button class="btn sm line" data-act="freela-proj" data-id="${x.id}">${ic('pencil', 15)}</button><button class="btn sm" data-act="fe-new" data-proj="${x.id}">+ Lançar horas</button></div></div>
    ${entryTable(p, x)}</div>`).join('') || '<div class="card empty small">Nenhum projeto neste escritório ainda.</div>'}
  ${o.loose.length ? `<div class="card section"><h3>Recebimentos sem projeto</h3>${o.loose.map(t => `<div class="row between small" style="padding:6px 0;cursor:pointer;border-bottom:1px solid var(--line)" data-act="freela-edit" data-id="${t.id}"><span>${dateBR(t.date)}</span><b class="num pos">${money(t.amount)}</b></div>`).join('')}</div>` : ''}`;
};
function openFreelaRate(p) {
  const m = openModal(`${modalHead('Valor da minha hora')}<div class="modal-body stack">
    ${moneyField('fr-myrate', myRate(p) || '', { big: true })}
    <p class="small muted">Vem preenchido nos projetos e lançamentos novos. Dá para mudar em cada projeto.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fr-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#fr-ok').addEventListener('click', () => { kvSet(p, 'freelaRate', parseMoney(val(m, '#fr-myrate'))); closeModal(); render(); });
}
function phoneMask(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
}
function openFreelaOffice(p, id) {
  const o = id ? getItem(p, 'freela', id) : { kind: 'office', name: '', people: ['', ''], email: '', phone: '' };
  let people = [...(o.people && o.people.length ? o.people : [o.contact || '', ''])];
  const m = openModal(`${modalHead(id ? 'Dados do escritório' : 'Novo escritório')}<div class="modal-body stack">
    <label class="field"><span>Nome do escritório</span><input class="input" id="fo-name" value="${esc(o.name)}" placeholder="Ex.: Escritório VM"></label>
    <div class="field"><span>Responsáveis</span><div id="fo-people" class="stack" style="gap:8px"></div><button type="button" class="btn sm ghost" id="fo-addp" style="margin-top:8px">+ Adicionar responsável</button></div>
    <div class="fields"><label class="field"><span>E-mail</span><input class="input" type="email" id="fo-email" value="${esc(o.email || '')}" placeholder="contato@escritorio.com.br"></label>
    <label class="field"><span>Telefone</span><input class="input" type="tel" inputmode="numeric" id="fo-phone" value="${esc(o.phone || '')}" placeholder="(00) 0 0000-0000"></label></div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="fo-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fo-ok">Salvar</button></div>`, { sm: true });
  const readPeople = () => [...m.querySelectorAll('#fo-people input')].map(i => i.value);
  const drawPeople = () => {
    m.querySelector('#fo-people').innerHTML = people.map((n, i) => `<div class="row" style="gap:6px"><input class="input grow" data-pi="${i}" value="${esc(n)}" placeholder="Nome do responsável">${people.length > 1 ? `<button type="button" class="icon-btn" data-prm="${i}" aria-label="Remover">${ic('x', 16)}</button>` : ''}</div>`).join('');
    m.querySelectorAll('[data-prm]').forEach(b => b.addEventListener('click', () => { people = readPeople(); people.splice(+b.dataset.prm, 1); drawPeople(); }));
  };
  drawPeople();
  m.querySelector('#fo-addp').addEventListener('click', () => { people = [...readPeople(), '']; drawPeople(); });
  m.querySelector('#fo-phone').addEventListener('input', e => { e.target.value = phoneMask(e.target.value); });
  m.querySelector('#fo-del')?.addEventListener('click', () => {
    if (fProjects(p).some(x => x.officeId === id)) return toast('Exclua os projetos deste escritório antes');
    confirmModal(`Excluir “${esc(o.name)}”?`, 'Excluir', () => { del(p, 'freela', id); UI.fo = null; });
  });
  m.querySelector('#fo-ok').addEventListener('click', () => {
    const name = val(m, '#fo-name').trim(); if (!name) return toast('Informe o nome do escritório');
    const saved = put(p, 'freela', { ...o, name, people: readPeople().map(x => x.trim()).filter(Boolean), email: val(m, '#fo-email').trim(), phone: val(m, '#fo-phone').trim() });
    if (id && o.name !== name) freelaJobs(p).filter(t => norm(t.office || '') === norm(o.name)).forEach(t => put(p, 'tx', { ...t, office: name }));
    if (!id) UI.fo = saved.id;
    closeModal(); toast(id ? 'Dados salvos' : 'Escritório criado'); render();
  });
}
function openFreelaProject(p, id, officeId) {
  const x = id ? getItem(p, 'freela', id) : { kind: 'project', v3: true, officeId: officeId || UI.fo || '', name: '', start: todayISO(), end: '', rate: myRate(p) || '', notes: '' };
  const offices = officeList(p);
  if (!offices.length) { toast('Cadastre um escritório primeiro'); return openFreelaOffice(p); }
  const m = openModal(`${modalHead(id ? 'Editar projeto' : 'Novo projeto')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>Escritório</span><select class="input" id="fp-office">${offices.map(o => `<option value="${esc(o.id)}" ${o.id === x.officeId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
    <label class="field full"><span>Projeto</span><input class="input" id="fp-name" value="${esc(x.name)}" placeholder="Ex.: Projeto X"></label>
    <label class="field"><span>Data de início</span><input class="input" type="date" id="fp-start" value="${x.start || ''}"></label>
    <label class="field"><span>Data de finalização</span><input class="input" type="date" id="fp-end" value="${x.end || ''}"></label>
    <label class="field"><span>Valor da minha hora neste projeto</span>${moneyField('fp-rate', x.rate || '')}</label>
    <label class="field"><span>Observações</span><input class="input" id="fp-notes" value="${esc(x.notes || '')}" placeholder="Opcional"></label></div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="fp-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fp-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#fp-del')?.addEventListener('click', () => confirmModal(`Excluir o projeto “${esc(x.name)}” e as horas lançadas nele? As receitas já recebidas continuam no extrato.`, 'Excluir', () => { fEntries(p).filter(e => e.projectId === id).forEach(e => del(p, 'freela', e.id)); del(p, 'freela', id); render(); }));
  m.querySelector('#fp-ok').addEventListener('click', () => {
    const name = val(m, '#fp-name').trim(); if (!name) return toast('Dê um nome ao projeto');
    const officeId = ensureOffice(p, val(m, '#fp-office'));
    const rate = parseMoney(val(m, '#fp-rate')); if (rate && !myRate(p)) kvSet(p, 'freelaRate', rate);
    put(p, 'freela', { ...x, v3: true, officeId, name, start: val(m, '#fp-start'), end: val(m, '#fp-end'), rate, notes: val(m, '#fp-notes').trim() });
    UI.fo = officeId; closeModal(); toast(id ? 'Projeto atualizado' : 'Projeto criado'); render();
  });
}
/* lançamento de horas: pago ou a pagar */
function openFreelaEntry(p, id, projectId) {
  const e = id ? getItem(p, 'freela', id) : null;
  const offices = officeList(p), projects = offices.flatMap(o => o.projects.map(x => ({ ...x, officeName: o.name })));
  if (!projects.length) { toast('Crie um projeto primeiro'); return openFreelaProject(p); }
  const pid = e?.projectId || projectId || (UI.fo && projects.find(x => x.officeId === UI.fo)?.id) || projects[0].id;
  const projOf = i => projects.find(x => x.id === i);
  const src = incomeSources(p).find(s => s.id === 'freela');
  const tx = e ? freelaJobs(p).filter(t => t.entryId === e.id) : [];
  let status = e ? (entryOwed(e) > 0 ? 'apagar' : 'pago') : 'apagar';
  const rcs = [...(tx[0]?.receipts || [])];
  let manual = !!(e && round2((e.hours || 0) * (e.rate || 0)) !== round2(e.value || 0));
  const m = openModal(`${modalHead(e ? 'Editar horas' : 'Lançar horas')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>Projeto</span><select class="input" id="fe-proj">${offices.filter(o => o.projects.length).map(o => `<optgroup label="${esc(o.name)}">${o.projects.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label class="field"><span>Data</span><input class="input" type="date" id="fe-date" value="${e?.date || todayISO()}"></label>
    <label class="field"><span>Horas trabalhadas (h:min:seg)</span><input class="input" id="fe-hours" inputmode="numeric" value="${e ? fmtHMS(e.hours) : ''}" placeholder="Ex.: 3:30:00"></label>
    <label class="field"><span>Valor da hora</span>${moneyField('fe-rate', e ? e.rate : (projOf(pid)?.rate || myRate(p) || ''))}</label>
    <label class="field"><span>Valor total</span>${moneyField('fe-value', e ? e.value : '')}</label></div>
    <p class="small muted" id="fe-calc"></p>
    <div class="seg dark" id="fe-status"><button type="button" data-v="pago">${ic('check', 16)} Pago</button><button type="button" data-v="apagar">${ic('hourglass', 16)} A pagar</button></div>
    <div id="fe-paybox" class="stack" style="gap:10px">
      <label class="field"><span>Data do pagamento</span><input class="input" type="date" id="fe-pdate" value="${tx[0]?.date || todayISO()}"></label>
      <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante</div><div class="fe-rc"></div></div>
      <label class="row small" style="gap:8px"><span class="switch"><input type="checkbox" id="fe-prop" ${(tx[0] ? tx[0].proportional !== false : (src ? src.proportional !== false : true)) ? 'checked' : ''}><i></i></span>Conta na renda do mês (entra na divisão das contas da casa)</label></div></div>
    <div class="modal-foot">${e ? '<button class="btn danger" id="fe-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fe-ok">Salvar</button></div>`, { sm: true });
  const calc = () => {
    const h = parseHMS(val(m, '#fe-hours')), r = parseMoney(val(m, '#fe-rate'));
    m.querySelector('#fe-calc').textContent = h && r ? `${fmtHMS(h)} × ${money(r)} = ${money(h * r)}${manual ? ' (valor total ajustado por você)' : ''}` : 'Informe as horas (ex.: 2:45:00) e o valor da hora.';
    if (h && r && !manual) m.querySelector('#fe-value').value = round2(h * r).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const drawStatus = () => {
    m.querySelectorAll('#fe-status button').forEach(b => b.classList.toggle('active', b.dataset.v === status));
    m.querySelector('#fe-paybox').style.display = status === 'pago' ? '' : 'none';
  };
  const drawRc = () => { const b = m.querySelector('.fe-rc'); b.innerHTML = receiptsHTML(rcs, { p }); bindReceipts(b, p, rcs, drawRc); };
  m.querySelector('#fe-hours').addEventListener('input', calc); m.querySelector('#fe-rate').addEventListener('input', calc);
  m.querySelector('#fe-value').addEventListener('input', () => { manual = true; calc(); });
  m.querySelector('#fe-proj').addEventListener('change', ev => { const r = projOf(ev.target.value)?.rate; if (r && !manual) { m.querySelector('#fe-rate').value = r.toLocaleString('pt-BR', { minimumFractionDigits: 2 }); calc(); } });
  m.querySelectorAll('#fe-status button').forEach(b => b.addEventListener('click', () => { status = b.dataset.v; drawStatus(); }));
  calc(); drawStatus(); drawRc();
  m.querySelector('#fe-del')?.addEventListener('click', () => confirmModal('Excluir este lançamento de horas? Se estava pago, a receita também sai do extrato.', 'Excluir', () => { tx.forEach(t => del(p, 'tx', t.id)); del(p, 'freela', e.id); render(); }));
  m.querySelector('#fe-ok').addEventListener('click', () => {
    const hours = parseHMS(val(m, '#fe-hours')), rate = parseMoney(val(m, '#fe-rate'));
    const value = parseMoney(val(m, '#fe-value')) || round2(hours * rate);
    if (!(value > 0)) return toast('Informe as horas e o valor da hora');
    const projectId = val(m, '#fe-proj'), proj = projOf(projectId);
    const saved = put(p, 'freela', { ...(e || { kind: 'entry' }), projectId, date: val(m, '#fe-date') || todayISO(), hours, rate, value, paid: status === 'pago' ? value : 0 });
    if (status === 'pago') {
      const base = { type: 'receita', category: 'freela', source: 'freela', amount: value, date: val(m, '#fe-pdate') || todayISO(), invoice: null, office: proj.officeName, projectId, entryId: saved.id, desc: `${proj.name} · ${proj.officeName}`, proportional: m.querySelector('#fe-prop').checked, payment: 'pix', receipts: rcs };
      put(p, 'tx', { ...(tx[0] || {}), ...base, id: tx[0]?.id || uid() });
      tx.slice(1).forEach(t => del(p, 'tx', t.id));
    } else tx.forEach(t => del(p, 'tx', t.id));
    UI.fo = proj.officeId; closeModal(); toast(e ? 'Lançamento atualizado' : 'Horas lançadas'); render();
  });
}
/* recebimentos antigos (sem lançamento de horas) */
function openFreela(p, txId) {
  const t = txId ? getItem(p, 'tx', txId) : null; if (!t) return;
  if (t.entryId && getItem(p, 'freela', t.entryId)) return openFreelaEntry(p, t.entryId);
  const rcs = [...(t.receipts || [])];
  const m = openModal(`${modalHead('Recebimento de freela')}<div class="modal-body stack">
    <div class="card soft small">${ic('building-2', 16)} <b>${esc(t.office || 'Sem escritório')}</b></div>
    ${moneyField('fr-amount', t.amount, { big: true })}
    <label class="field"><span>Data do recebimento</span><input class="input" type="date" id="fr-date" value="${t.date}"></label>
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante</div><div class="fr-rc"></div></div>
    <label class="row small" style="gap:8px"><span class="switch"><input type="checkbox" id="fr-prop" ${t.proportional !== false ? 'checked' : ''}><i></i></span>Conta na renda do mês</label></div>
    <div class="modal-foot"><button class="btn danger" id="fr-del" style="margin-right:auto">Excluir</button><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="fr-ok">Salvar</button></div>`, { sm: true });
  const drawRc = () => { const b = m.querySelector('.fr-rc'); b.innerHTML = receiptsHTML(rcs, { p }); bindReceipts(b, p, rcs, drawRc); };
  drawRc();
  m.querySelector('#fr-del').addEventListener('click', () => confirmModal('Excluir este recebimento?', 'Excluir', () => { del(p, 'tx', t.id); render(); }));
  m.querySelector('#fr-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#fr-amount')); if (!(amount > 0)) return toast('Informe o valor');
    put(p, 'tx', { ...t, amount, date: val(m, '#fr-date') || t.date, proportional: m.querySelector('#fr-prop').checked, receipts: rcs });
    closeModal(); render();
  });
}

/* =================== casamento =================== */
/* Pagamentos ao fornecedor: cada um é "pago" ou "a pagar" (com data limite).
   Parcelas do cartão contam como pagas quando chega o vencimento.
   Estado de cada um: pago (verde) · devido (rosa escuro: a pagar e a data já chegou) · futuro (amarelo: ainda não venceu). */
const pState = x => (x.status === 'apagar' ? (x.date && x.date > todayISO() ? 'futuro' : 'devido') : (!x.date || x.date <= todayISO() ? 'pago' : 'futuro'));
const P_COLOR = { pago: 'var(--ok)', devido: '#A3245E', futuro: '#B7791F' };
const P_LABEL = { pago: 'Pago', devido: 'A pagar', futuro: 'A vencer' };
const isDue = x => pState(x) === 'pago';
const wPayments = w => (w.payments || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
const wEntrada = w => (w.v2 ? 0 : (w.entrada != null ? Number(w.entrada) || 0 : Math.max(round2((w.paid || 0) - wPayments(w)), 0)));
const wPaid = w => round2(wEntrada(w) + (w.payments || []).filter(isDue).reduce((a, x) => a + (Number(x.amount) || 0), 0));
const wName = w => w.supplier || w.what || 'Fornecedor';
const isGift = w => w.payer === 'presente';
const giverName = w => w.giver || 'Presente';
const wGift = w => (isGift(w) ? Math.min(Math.max(w.giftAmount != null ? Number(w.giftAmount) || 0 : (w.total || 0), 0), w.total || 0) : 0);
const sumBy = (w, who, st) => round2((w.payments || []).filter(x => (x.by || 'casal') === who && pState(x) === st).reduce((a, x) => a + (Number(x.amount) || 0), 0));
function weddingSplit(w) {
  const gift = wGift(w), ours = round2((w.total || 0) - gift), ent = wEntrada(w), entGift = (w.entradaBy || 'casal') === 'presente';
  const paidUs = round2(sumBy(w, 'casal', 'pago') + (entGift ? 0 : ent)), paidGift = round2(sumBy(w, 'presente', 'pago') + (entGift ? ent : 0));
  return { gift, ours, paidUs, paidGift, schedUs: sumBy(w, 'casal', 'futuro'), schedGift: sumBy(w, 'presente', 'futuro'), dueUs: sumBy(w, 'casal', 'devido'), dueGift: sumBy(w, 'presente', 'devido'), leftUs: Math.max(round2(ours - paidUs), 0), leftGift: Math.max(round2(gift - paidGift), 0) };
}
/* versão anterior: entrada e data limite ficavam no fornecedor; viram pagamentos na lista */
function migrateWedding() {
  all('casa', 'wedding').filter(w => !w.v2).forEach(w => {
    const pays = [...(w.payments || [])], ent = wEntrada(w);
    if (ent > 0) pays.unshift({ id: uid(), date: '', amount: ent, by: w.entradaBy || 'casal', method: '', note: 'Entrada', receipts: [] });
    const tmp = { ...w, v2: true, payments: pays }, sp = weddingSplit(tmp);
    const rest = round2(sp.leftUs - sp.schedUs - sp.dueUs);
    if (w.deadline && rest > 0) pays.push({ id: uid(), date: w.deadline, amount: rest, by: 'casal', method: '', status: 'apagar', note: 'Restante', receipts: [] });
    put('casa', 'wedding', { ...w, v2: true, payments: pays, entrada: 0, paid: round2(pays.filter(isDue).reduce((a, x) => a + x.amount, 0)) });
  });
}
function weddingStatus(w) {
  const sp = weddingSplit(w), paid = wPaid(w), left = sp.leftUs;
  const giftLbl = isGift(w) ? (sp.gift >= (w.total || 0) ? `Presente de ${giverName(w)}` : `Parte presente de ${giverName(w)}`) : '';
  if (w.total > 0 && sp.leftUs <= 0 && sp.leftGift <= 0) return { k: 'pago', label: giftLbl ? `Pago · ${giftLbl.toLowerCase()}` : 'Pago', cls: 'ok', left, paid, sp, giftLbl };
  if (sp.dueUs + sp.dueGift > 0) return { k: 'devido', label: 'Pagamento vencido', cls: 'late', left, paid, sp, giftLbl };
  if (sp.schedUs + sp.schedGift >= sp.leftUs + sp.leftGift - 0.01) return { k: 'agendado', label: 'Pagamentos agendados', cls: 'pend', left, paid, sp, giftLbl };
  if (!sp.leftUs && sp.leftGift) return { k: 'presente', label: giftLbl, cls: 'gift', left, paid, sp, giftLbl };
  if (paid > 0) return { k: 'entrada', label: 'Pagando', cls: 'pend', left, paid, sp, giftLbl };
  return { k: 'falta', label: 'A pagar', cls: 'pend', left, paid, sp, giftLbl };
}
const nextDue = w => (w.payments || []).filter(x => pState(x) !== 'pago' && x.date).sort((a, b) => a.date.localeCompare(b.date))[0];
VIEWS.casamento = () => {
  migrateWedding();
  const items = all('casa', 'wedding').sort((a, b) => ((nextDue(a)?.date) || '9999').localeCompare((nextDue(b)?.date) || '9999') || wName(a).localeCompare(wName(b)));
  const sps = items.map(weddingSplit);
  const total = sum(items, w => w.total), giftTot = sum(sps, x => x.gift), oursTot = round2(total - giftTot);
  const paidUs = sum(sps, x => Math.min(x.paidUs, x.ours)), paidGift = sum(sps, x => Math.min(x.paidGift, x.gift));
  const leftUs = sum(sps, x => x.leftUs), leftGift = sum(sps, x => x.leftGift), sched = sum(sps, x => x.schedUs + x.schedGift);
  const RED = '#B42318', ofTotal = v => (total ? pct(v / total * 100) + ' do valor total' : '—');
  const stat = (icon, top, who, v, color, sub) => `<div class="card stat"><div class="label"><span class="dot-ic">${ic(icon)}</span><span class="wl"><b>${top}</b><span>${who}</span></span></div><div class="val num" style="color:${color}">${money(v)}</div><div class="sub">${sub}</div></div>`;
  return `<div class="card hero"><div class="label">${ic('rings')} Total do casamento</div><div class="big num">${money(total)}</div><div class="hero-pct"><div>${ic('check', 15)} <b>${total ? pct((paidUs + paidGift) / total * 100) : '0%'}</b> já pago <span class="num">${money(paidUs + paidGift)}</span></div><div>${ic('hourglass', 15)} <b>${total ? pct(round2(Math.max(total - paidUs - paidGift, 0)) / total * 100) : '0%'}</b> falta pagar <span class="num">${money(round2(Math.max(total - paidUs - paidGift, 0)))}</span></div></div><div class="small" style="opacity:.92;margin-top:8px">Parte dos noivos ${money(oursTot)}${giftTot ? ` · ${ic('gift', 14)} presentes ${money(giftTot)}` : ''}${sched ? ` · ${money(sched)} a vencer` : ''}</div></div>
  <div class="grid g2 section wed-stats">
    ${stat('check', 'Pago', 'noivos', paidUs, 'var(--ok)', ofTotal(paidUs))}
    ${stat('gift', 'Pago', 'presentes', paidGift, 'var(--ok)', ofTotal(paidGift))}
    ${stat('hourglass', 'A pagar', 'noivos', leftUs, RED, ofTotal(leftUs))}
    ${stat('gift', 'A pagar', 'presentes', leftGift, RED, ofTotal(leftGift))}
  </div>
  <div class="card section"><div class="card-title"><h3>Fornecedores</h3><div class="row wrap"><button class="btn sm line" data-act="wed-import">${ic('upload')} Importar planilha</button><button class="btn sm" data-act="wed-edit">+ Adicionar fornecedor</button></div></div>
    ${items.length ? `<div class="wed-row v3 head"><span>Fornecedor</span><span>Descrição</span><span class="r">Total</span><span class="r">Já pago</span><span></span></div>
    ${items.map(w => { const st = weddingStatus(w), sp = st.sp; return `<div class="wed-row v3" data-act="wed-edit" data-id="${w.id}">
      <b class="ellipsis">${esc(wName(w))}${isGift(w) ? ` <span style="color:#98A2B3">${ic('gift', 13)}</span>` : ''}</b><span class="w-sup ellipsis">${esc(w.supplier ? (w.what || '—') : '—')}</span><span class="w-tot num">${money(w.total)}</span><span class="w-paid num" style="color:var(--ok)">${money(st.paid)}</span>
      <span class="w-st">${sp.leftUs > 0.01 || sp.leftGift > 0.01 ? `<button class="btn sm pay-yellow" data-act="wed-pay" data-id="${w.id}">Pagar</button>` : `<span class="pill ok">Pago</span>`}</span></div>`; }).join('')}`
    : `<div class="empty"><div class="e-ic">${ic('rings')}</div>Adicione os fornecedores do casamento um a um ou importe a planilha de vocês.<br><span class="small">Os valores daqui não entram no saldo nem nas despesas do mês da tela inicial.</span></div>`}
  </div>`;
};
const PAY_METHODS = [['pix', 'Pix / transferência'], ['dinheiro', 'Dinheiro'], ['boleto', 'Boleto'], ['debito', 'Cartão de débito'], ['cartao', 'Cartão de crédito']];
const methodSelect = (id, cur = 'pix') => `<select class="input" id="${id}">${PAY_METHODS.map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const methodText = x => (x.method === 'cartao' ? (x.cardName || 'Cartão de crédito') : ((PAY_METHODS.find(m => m[0] === x.method) || [])[1] || ''));
const whoSelect = (id, cur, giver) => `<select class="input" id="${id}"><option value="casal" ${cur !== 'presente' ? 'selected' : ''}>Nós</option><option value="presente" ${cur === 'presente' ? 'selected' : ''}>${esc(giver || 'Quem deu o presente')}</option></select>`;
/* formulário de novo pagamento (usado no fornecedor e no botão Pagar) */
function payFormHTML(k, { amount = '', gift = false, giver = '', allowPending = true } = {}) {
  const cards = all('casa', 'cards');
  return `${allowPending ? `<div class="seg dark" id="${k}-st" style="margin-bottom:10px"><button type="button" data-v="pago" class="active">${ic('check', 16)} Pago</button><button type="button" data-v="apagar">${ic('hourglass', 16)} A pagar</button></div>` : ''}
  <div class="fields">
    <label class="field"><span>Valor</span>${moneyField(`${k}-v`, amount)}</label>
    <label class="field"><span id="${k}-dl">Data do pagamento</span><input class="input" type="date" id="${k}-d" value="${todayISO()}"></label>
    <label class="field ${k}-paidonly"><span>Forma de pagamento</span>${methodSelect(`${k}-m`)}</label>
    ${gift ? `<label class="field"><span>Quem paga</span>${whoSelect(`${k}-by`, 'casal', giver)}</label>` : ''}
    <div class="full ${k}-card fields" style="display:none">
      <label class="field"><span>Cartão</span><select class="input" id="${k}-c">${cards.map(c => `<option value="${c.id}" data-close="${c.closingDay}" data-due="${c.dueDay}">${esc(c.name)}</option>`).join('')}<option value="outro" data-close="" data-due="">Outro cartão</option></select></label>
      <label class="field"><span>Parcelas</span><input class="input" type="number" min="1" max="24" id="${k}-n" value="1"></label>
      <label class="field"><span>Dia do vencimento da fatura</span><input class="input" type="number" min="1" max="31" id="${k}-due" placeholder="Ex.: 5"></label>
      <label class="field"><span>1ª parcela vence em</span><input class="input" type="date" id="${k}-first"></label>
      <label class="field full ${k}-cname" style="display:none"><span>Nome do cartão</span><input class="input" id="${k}-cname" placeholder="Ex.: Nubank da Thaís"></label>
      <div class="full small muted" id="${k}-prev"></div></div></div>`;
}
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const payStatus = (m, k) => m.querySelector(`#${k}-st button.active`)?.dataset.v || 'pago';
function bindPayForm(m, k) {
  const card = () => {
    const pending = payStatus(m, k) === 'apagar';
    m.querySelectorAll(`.${k}-paidonly`).forEach(el => { el.style.display = pending ? 'none' : ''; });
    m.querySelector(`#${k}-dl`).textContent = pending ? 'Data limite' : 'Data do pagamento';
    const isCard = !pending && val(m, `#${k}-m`) === 'cartao';
    m.querySelector(`.${k}-card`).style.display = isCard ? '' : 'none';
    const sel = m.querySelector(`#${k}-c`), opt = sel.selectedOptions[0];
    m.querySelector(`.${k}-cname`).style.display = sel.value === 'outro' ? '' : 'none';
    return { isCard, opt };
  };
  const prev = () => {
    const { isCard } = card(); if (!isCard) return;
    const r = readPayForm(m, k, { preview: true });
    m.querySelector(`#${k}-prev`).textContent = r && r.length ? `${r.length > 1 ? `${r.length}x de ${money(r[0].amount)}` : 'À vista'} · 1ª parcela vence em ${dateBR(r[0].date)}${r.length > 1 ? `, última em ${dateBR(r[r.length - 1].date)}` : ''}` : 'Informe o valor, o dia do vencimento e a data da 1ª parcela.';
  };
  let firstManual = false;
  const autoFirst = () => {
    if (firstManual) return;
    const dueDay = Number(val(m, `#${k}-due`)), date = val(m, `#${k}-d`) || todayISO(), sel = val(m, `#${k}-c`), cc = sel !== 'outro' ? cardById(sel) : null;
    if (!(dueDay >= 1 && dueDay <= 31)) return;
    let ym;
    if (cc && Number(cc.dueDay) === dueDay && cc.closingDay) ym = invoiceMonthFor(cc, date);
    else { ym = date.slice(0, 7); while (dueDateOf({ dueDay }, ym) < addDays(date, 8)) ym = addMonths(ym, 1); }
    m.querySelector(`#${k}-first`).value = dueDateOf({ dueDay }, ym);
  };
  const fillDays = () => { const { opt } = card(); if (opt && opt.value !== 'outro') m.querySelector(`#${k}-due`).value = opt.dataset.due; autoFirst(); prev(); };
  m.querySelector(`#${k}-first`).addEventListener('input', () => { firstManual = true; prev(); });
  [`#${k}-d`, `#${k}-due`].forEach(sl => m.querySelector(sl).addEventListener('input', () => { autoFirst(); }));
  m.querySelectorAll(`#${k}-st button`).forEach(b => b.addEventListener('click', () => { m.querySelectorAll(`#${k}-st button`).forEach(x => x.classList.toggle('active', x === b)); fillDays(); }));
  m.querySelector(`#${k}-m`).addEventListener('change', fillDays);
  m.querySelector(`#${k}-c`).addEventListener('change', fillDays);
  [`#${k}-v`, `#${k}-d`, `#${k}-n`, `#${k}-due`].forEach(s => m.querySelector(s).addEventListener('input', prev));
  fillDays();
}
/* devolve os pagamentos (1 ou várias parcelas com o vencimento de cada fatura) */
function readPayForm(m, k, { preview = false, receipts = [] } = {}) {
  const amount = parseMoney(val(m, `#${k}-v`)); if (!(amount > 0)) { if (!preview) toast('Informe o valor'); return null; }
  const date = val(m, `#${k}-d`) || todayISO(), by = m.querySelector(`#${k}-by`) ? val(m, `#${k}-by`) : 'casal';
  if (payStatus(m, k) === 'apagar') return [{ id: uid(), date, amount, by, method: '', status: 'apagar', receipts }];
  const method = val(m, `#${k}-m`);
  if (method !== 'cartao') return [{ id: uid(), date, amount, by, method, receipts }];
  const dueDay = Number(val(m, `#${k}-due`)), firstDate = val(m, `#${k}-first`);
  if (!(dueDay >= 1 && dueDay <= 31) || !firstDate) { if (!preview) toast('Informe o dia do vencimento e a data da 1ª parcela'); return null; }
  const sel = val(m, `#${k}-c`), cardName = sel === 'outro' ? (val(m, `#${k}-cname`).trim() || 'Cartão de crédito') : (cardById(sel)?.name || 'Cartão');
  const n = Math.max(1, Math.min(24, Number(val(m, `#${k}-n`)) || 1)), per = round2(amount / n), group = uid(), cc = { dueDay };
  const first = firstDate.slice(0, 7);
  return Array.from({ length: n }, (_, i) => ({ id: uid(), date: i === 0 ? firstDate : dueDateOf(cc, addMonths(first, i)), purchase: date, amount: i < n - 1 ? per : round2(amount - per * (n - 1)), by, method, cardName, inst: n > 1 ? { k: i + 1, n, group } : null, receipts: i === 0 ? receipts : [] }));
}
function openWedding(id) {
  if (id) migrateWedding();
  const w = id ? getItem('casa', 'wedding', id) : { what: '', supplier: '', total: 0, notes: '', payments: [], payer: 'casal', v2: true };
  let pays = (w.payments || []).map(x => ({ id: x.id || uid(), by: 'casal', ...x })), payer = w.payer || 'casal';
  let newRc = [];
  let giftAll = isGift(w) ? (w.giftAmount == null || wGift(w) >= (w.total || 0)) : false;
  const m = openModal(`${modalHead(id ? esc(wName(w)) : 'Novo fornecedor')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>Fornecedor</span><input class="input" id="w-sup" value="${esc(w.supplier || '')}" placeholder="Ex.: Buffet Sabor & Arte"></label>
    <label class="field full"><span>Descrição</span><input class="input" id="w-what" value="${esc(w.what || '')}" placeholder="Ex.: Buffet, fotógrafo, vestido"></label>
    <label class="field full"><span>Contratado (valor total)</span>${moneyField('w-total', w.total)}</label>
    <div class="field full"><span>Quem paga</span><div class="seg" id="w-payer"><button type="button" data-v="casal">${ic('users', 16)} Só nós</button><button type="button" data-v="presente">${ic('gift', 16)} Tem presente (tudo ou uma parte)</button></div></div>
    <div class="full w-g card" style="background:#F7F8FA;box-shadow:none;padding:14px"><div class="fields">
      <label class="field full"><span>Presente de quem?</span><input class="input" id="w-giver" value="${esc(w.giver || '')}" placeholder="Ex.: Meus sogros"></label>
      <div class="field full"><span>Quanto do valor é presente</span><div class="seg" id="w-gall"><button type="button" data-v="1">Tudo</button><button type="button" data-v="0">Uma parte</button></div></div>
      <label class="field" id="w-gamt-f"><span>Valor do presente</span>${moneyField('w-gamt', w.giftAmount != null ? w.giftAmount : '')}</label>
      <div class="field" id="w-gours" style="align-self:end"></div></div></div>
    </div>
    <div class="card pay-box">
      <div class="small" style="font-weight:700;margin-bottom:8px">Novo pagamento</div>
      <div id="w-pf"></div>
      <div class="row between wrap" style="gap:8px;margin-top:10px"><div class="w-newrc"></div><button type="button" class="btn sm" id="w-padd">+ Adicionar</button></div></div>
    <div class="card pay-box">
      <b>Pagamentos ao fornecedor</b>
      <div class="small muted" style="margin:10px 0 4px">Transações</div>
      <div class="pay-row head"><span>Data</span><span>Quem pagou</span><span>Valor</span><span>Parcela</span><span></span></div>
      <div id="w-pays"></div>
      <div id="w-sum" style="margin-top:12px"></div></div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="w-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="w-ok">Salvar</button></div>`);
  const drawPayForm = () => { m.querySelector('#w-pf').innerHTML = payFormHTML('wq', { gift: payer === 'presente', giver: val(m, '#w-giver').trim() }); bindPayForm(m, 'wq'); };
  const draft = () => {
    const total = parseMoney(val(m, '#w-total'));
    return { ...w, v2: true, entrada: 0, total, payer, giver: val(m, '#w-giver').trim(), giftAmount: payer === 'presente' ? (giftAll ? total : parseMoney(val(m, '#w-gamt'))) : null, payments: pays };
  };
  const draw = () => {
    const gv = val(m, '#w-giver').trim() || 'Quem deu o presente';
    m.querySelectorAll('#wq-by option[value=presente]').forEach(o => { o.textContent = gv; });
    m.querySelectorAll('#w-payer button').forEach(b => b.classList.toggle('active', b.dataset.v === payer));
    m.querySelectorAll('#w-gall button').forEach(b => b.classList.toggle('active', (b.dataset.v === '1') === giftAll));
    m.querySelectorAll('.w-g').forEach(el => { el.style.display = payer === 'presente' ? '' : 'none'; });
    m.querySelector('#w-gamt-f').style.display = giftAll ? 'none' : '';
    const d = draft(), sp = weddingSplit(d), total = d.total;
    m.querySelector('#w-gours').innerHTML = giftAll ? '' : `<div class="small">Nossa parte: <b class="num">${money(sp.ours)}</b></div>`;
    m.querySelector('#w-pays').innerHTML = pays.length ? pays.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(x => { const st = pState(x); return `<div class="w-pay" data-pid="${x.id}">
      <div class="pay-row"><span>${x.date ? dateBR(x.date) : '—'}</span><span>${x.by === 'presente' ? esc(gv) : 'Nós'}</span><b class="num" style="color:${P_COLOR[st]}">${money(x.amount)}</b><span>${x.inst ? `${x.inst.k}/${x.inst.n}` : 'À vista'}</span><button type="button" class="icon-btn" data-rm="${x.id}" aria-label="Remover">${ic('x', 16)}</button></div>
      <div class="row between small muted wrap" style="gap:8px"><span><span style="color:${P_COLOR[st]};font-weight:600">${P_LABEL[st]}</span>${x.note ? ` · ${esc(x.note)}` : ''}${methodText(x) ? ` · ${esc(methodText(x))}` : ''}${x.purchase && x.purchase !== x.date ? ` · compra em ${dateBR(x.purchase)}` : ''}${x.status === 'apagar' ? ` · <a href="#" data-paynow="${x.id}">marcar como pago</a>` : ''}</span>${receiptsHTML(x.receipts || [], { p: 'casa' }).replace('class="rc-list"', 'class="rc-list sm"')}</div></div>`; }).join('') : '<div class="small muted" style="padding:6px 0">Nenhum pagamento lançado.</div>';
    const line = (l, v, c) => `<div class="row between small"><span>${l}</span><span class="num" ${c ? `style="color:${c}"` : ''}>${v}</span></div>`;
    const fut = sp.schedUs + sp.schedGift, due = sp.dueUs + sp.dueGift;
    m.querySelector('#w-sum').innerHTML = `${line('Contratado', money(total))}${payer === 'presente' ? `${line(`${ic('gift', 12)} Presente de ${esc(gv)}`, money(sp.gift))}${line('Nossa parte', money(sp.ours))}` : ''}
      ${line('Pago', money(sp.paidUs + sp.paidGift), P_COLOR.pago)}${due ? line('A pagar (data já chegou)', money(due), P_COLOR.devido) : ''}${fut ? line('A vencer', money(fut), P_COLOR.futuro) : ''}
      <div class="row between" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)"><b>Falta do valor total</b><b class="num" style="color:${total - sp.paidUs - sp.paidGift > 0.01 ? P_COLOR.devido : 'var(--ok)'}">${money(Math.max(round2(total - sp.paidUs - sp.paidGift), 0))}</b></div>
      ${payer === 'presente' ? `<div class="small muted" style="margin:2px 0 6px">Nós pagamos ${money(sp.paidUs)} · ${esc(gv)} pagou ${money(sp.paidGift)}</div>` : ''}
      <div class="row between"><b>Falta nós pagarmos</b><b class="num" style="color:${sp.leftUs > 0 ? P_COLOR.devido : 'var(--ok)'}">${money(sp.leftUs)}</b></div>
      ${payer === 'presente' ? `<div class="row between"><b>Falta ${esc(gv)} pagar</b><b class="num" style="color:${sp.leftGift > 0 ? P_COLOR.devido : 'var(--ok)'}">${money(sp.leftGift)}</b></div>` : ''}`;
    m.querySelectorAll('.w-pay').forEach(row => { const x = pays.find(y => y.id === row.dataset.pid); x.receipts = x.receipts || []; bindReceipts(row, 'casa', x.receipts, draw); });
    const nr = m.querySelector('.w-newrc'); nr.innerHTML = receiptsHTML(newRc, { p: 'casa' }).replace('class="rc-list"', 'class="rc-list sm"'); bindReceipts(nr, 'casa', newRc, draw);
    m.querySelectorAll('[data-paynow]').forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); const x = pays.find(y => y.id === a.dataset.paynow); delete x.status; x.method = x.method || 'pix'; if (x.date > todayISO()) x.date = todayISO(); toast('Marcado como pago'); draw(); }));
    m.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      const x = pays.find(y => y.id === b.dataset.rm);
      pays = x?.inst ? pays.filter(y => y.inst?.group !== x.inst.group) : pays.filter(y => y.id !== b.dataset.rm);
      if (x?.inst) toast('Parcelamento removido');
      draw();
    }));
  };
  m.querySelectorAll('#w-payer button').forEach(b => b.addEventListener('click', () => { payer = b.dataset.v; drawPayForm(); draw(); }));
  m.querySelectorAll('#w-gall button').forEach(b => b.addEventListener('click', () => { giftAll = b.dataset.v === '1'; if (!giftAll && !parseMoney(val(m, '#w-gamt'))) { const t = parseMoney(val(m, '#w-total')), pd = weddingSplit(draft()).paidUs; if (t > pd) m.querySelector('#w-gamt').value = round2(t - pd).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); } draw(); }));
  ['#w-total', '#w-gamt', '#w-giver'].forEach(s => m.querySelector(s).addEventListener('input', draw));
  m.querySelector('#w-padd').addEventListener('click', () => {
    const list = readPayForm(m, 'wq', { receipts: [...newRc] }); if (!list) return;
    pays.push(...list); newRc = [];
    toast(list.length > 1 ? `${list.length} parcelas lançadas` : (list[0].status === 'apagar' ? 'Valor a pagar lançado' : 'Pagamento adicionado'));
    drawPayForm(); draw();
  });
  drawPayForm(); draw();
  m.querySelector('#w-del')?.addEventListener('click', () => confirmModal(`Excluir “${esc(wName(w))}”?`, 'Excluir', () => del('casa', 'wedding', id)));
  m.querySelector('#w-ok').addEventListener('click', () => {
    const supplier = val(m, '#w-sup').trim(), what = val(m, '#w-what').trim();
    if (!supplier && !what) return toast('Informe o fornecedor');
    const d = draft();
    if (payer === 'presente' && !giftAll && d.giftAmount > d.total) return toast('O presente não pode ser maior que o contratado');
    put('casa', 'wedding', { ...d, supplier, what, payments: pays.map(x => (payer === 'presente' ? x : { ...x, by: 'casal' })), paid: round2(pays.filter(isDue).reduce((a, x) => a + x.amount, 0)) });
    closeModal(); render();
  });
}
/* atalho do botão Novo: pagamento a um fornecedor existente ou fornecedor novo */
function openWeddingQuick() {
  const items = all('casa', 'wedding').sort((a, b) => wName(a).localeCompare(wName(b)));
  if (!items.length) return openWedding();
  const m = openModal(`${modalHead('Novo gasto do casamento')}<div class="modal-body stack">
    <label class="field"><span>Fornecedor</span><select class="input" id="wq0">${items.map(w => `<option value="${w.id}">${esc(wName(w))}${w.what && w.supplier ? ` · ${esc(w.what)}` : ''}</option>`).join('')}<option value="">+ Novo fornecedor</option></select></label>
    <p class="small muted">Escolha o fornecedor para lançar um pagamento (à vista ou parcelado no cartão), ou cadastre um fornecedor novo.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wq0-ok">Continuar</button></div>`, { sm: true });
  m.querySelector('#wq0-ok').addEventListener('click', () => { const id = val(m, '#wq0'); id ? openWeddingPay(id) : openWedding(); });
}
function openWeddingPay(id) {
  migrateWedding();
  const w = getItem('casa', 'wedding', id), sp = weddingSplit(w), gift = isGift(w);
  const pend = (w.payments || []).filter(x => x.status === 'apagar').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const due = x => Math.max(round2(x === 'presente' ? sp.leftGift - sp.schedGift : sp.leftUs - sp.schedUs), 0);
  const rcs = [];
  const m = openModal(`${modalHead(`Pagar · ${esc(wName(w))}`)}<div class="modal-body stack">
    ${pend.length ? `<div><div class="small muted" style="font-weight:600;margin-bottom:6px">Valores a pagar já lançados</div>${pend.map(x => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${x.date ? dateBR(x.date) : '—'} · <b class="num" style="color:${P_COLOR[pState(x)]}">${money(x.amount)}</b></span><button class="btn sm" data-paypend="${x.id}">Pagar este</button></div>`).join('')}</div><div class="small muted" style="font-weight:600">Ou lance outro pagamento</div>` : ''}
    ${payFormHTML('wp', { amount: pend.length ? '' : due(sp.leftUs - sp.schedUs > 0 || !gift ? 'casal' : 'presente'), gift, giver: w.giver, allowPending: false })}
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante</div><div class="wp-rc"></div></div>
    <p class="small muted">Falta pagar: nós ${money(sp.leftUs)}${gift ? ` · ${esc(giverName(w))} ${money(sp.leftGift)}` : ''}. No cartão, as parcelas são lançadas com o vencimento de cada fatura. Fica só na aba Casamento e não mexe no saldo da casa.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wp-ok">Registrar pagamento</button></div>`, { sm: true });
  bindPayForm(m, 'wp');
  if (gift && !(sp.leftUs - sp.schedUs > 0)) m.querySelector('#wp-by').value = 'presente';
  m.querySelector('#wp-by')?.addEventListener('change', e => { m.querySelector('#wp-v').value = due(e.target.value).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); });
  const drawRc = () => { const b = m.querySelector('.wp-rc'); b.innerHTML = receiptsHTML(rcs, { p: 'casa' }); bindReceipts(b, 'casa', rcs, drawRc); };
  drawRc();
  const save = payments => put('casa', 'wedding', { ...w, v2: true, payments, paid: round2(payments.filter(isDue).reduce((a, x) => a + x.amount, 0)) });
  m.querySelectorAll('[data-paypend]').forEach(b => b.addEventListener('click', () => {
    const payments = (w.payments || []).map(x => (x.id === b.dataset.paypend ? { ...x, status: undefined, method: x.method || 'pix', date: x.date && x.date < todayISO() ? x.date : todayISO(), receipts: [...(x.receipts || []), ...rcs] } : x));
    save(payments); closeModal(); toast('Pagamento registrado'); render();
  }));
  m.querySelector('#wp-ok').addEventListener('click', () => {
    const list = readPayForm(m, 'wp', { receipts: [...rcs] }); if (!list) return;
    save([...(w.payments || []), ...list]);
    closeModal(); toast(list.length > 1 ? `${list.length} parcelas lançadas` : 'Pagamento registrado'); render();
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
  'fab-freela': () => { UI.fab = false; render(); openFreelaEntry(UI.profile); },
  'fab-wed': () => { UI.fab = false; render(); openWeddingQuick(); },
  'inv-import': d => openInvoiceImport(d.id),
  'freela-new': () => { UI.view = 'freela'; render(); },
  'freela-edit': d => openFreela(UI.profile, d.id),
  'freela-rate': () => openFreelaRate(UI.profile),
  'freela-office': d => openFreelaOffice(UI.profile, d.id),
  'freela-proj': d => openFreelaProject(UI.profile, d.id, d.office),
  'fe-new': d => openFreelaEntry(UI.profile, null, d.proj),
  'fe-edit': d => openFreelaEntry(UI.profile, d.id),
  'fo-open': d => { UI.fo = d.id; render(); window.scrollTo(0, 0); },
  'fo-back': () => { UI.fo = null; render(); },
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
  const setEdit = patch => { const e = { ...catEdits(profile) }; e[c.id] = { ...(e[c.id] || {}), ...patch }; kvSet(profile, 'catEdits', e); };
  m.querySelector('#nc-del')?.addEventListener('click', () => confirmSub(`Excluir a categoria “${esc(c.name)}”? Os lançamentos dela continuam no extrato.`, () => {
    if (c.builtin) setEdit({ deleted: true }); else del(profile, 'cats', c.id);
    close(); toast('Categoria excluída'); onDone && onDone(null);
  }));
  m.querySelector('#nc-ok').addEventListener('click', () => {
    const name = val(m, '#nc-name').trim(); if (!name) return toast('Dê um nome para a categoria');
    if (c.builtin) { setEdit({ name, icon, color }); close(); toast('Categoria salva'); return onDone && onDone(c); }
    const item = put(profile, 'cats', { ...c, id: c.id || 'c_' + uid(), name, icon, color });
    close(); toast('Categoria salva'); onDone && onDone(item);
  });
}
function confirmSub(msg, fn) {
  const { m, close } = openSub(`<div class="modal-body stack"><p>${msg}</p></div><div class="modal-foot"><button class="btn line" id="cs-no">Cancelar</button><button class="btn danger" id="cs-yes">Excluir</button></div>`);
  m.querySelector('#cs-no').addEventListener('click', close);
  m.querySelector('#cs-yes').addEventListener('click', () => { close(); fn(); });
}
function categoriesCardHTML(p) {
  const list = expCats(p), gone = builtinCats(p).filter(c => c.deleted);
  return `<div class="card"><div class="card-title"><h3>Categorias</h3><button class="btn sm ghost" data-act="cat-new">+ Nova categoria</button></div>
    <p class="small muted" style="margin-top:0">Toque numa categoria para editar o nome, o ícone e a cor, ou para excluir.</p>
    <div class="chips">${list.map(c => `<button class="chip" data-act="cat-edit" data-id="${c.id}"><span class="cat-ic" style="width:24px;height:24px;border-radius:8px;background:${c.color}33">${ic(c.icon, 15)}</span>${esc(c.name)}${ic('pencil', 13)}</button>`).join('')}</div>
    ${gone.length ? `<div class="small muted" style="margin-top:12px">Excluídas: ${gone.map(c => `${esc(c.name)} <a href="#" data-act="cat-restore" data-id="${c.id}">restaurar</a>`).join(' · ')}</div>` : ''}</div>`;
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
  'cat-edit': d => openCategory(UI.profile, getItem(UI.profile, 'cats', d.id) || builtinCats(UI.profile).find(c => c.id === d.id), () => render()),
  'cat-restore': d => { const e = { ...catEdits(UI.profile) }; if (e[d.id]) { e[d.id] = { ...e[d.id] }; delete e[d.id].deleted; kvSet(UI.profile, 'catEdits', e); } render(); },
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
