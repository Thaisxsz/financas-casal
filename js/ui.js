'use strict';
/* Telas e navegação. */

const UI = {
  profile: LS.get('profile', 'casa'),
  view: 'dashboard',
  month: curMonth(),
  fab: false,
  q: '', ftype: 'all',
  pin: '', pinStage: null, pinFirst: '', pinBusy: false,
  casaOk: false,
  lastActive: Date.now(),
};
if (!PROFILES[UI.profile]) UI.profile = 'casa';

function navItems(p) {
  return [
    ['dashboard', '' + ic('house') + '', 'Dashboard'],
    ['graficos', '' + ic('chart-pie') + '', 'Gráficos'],
    ['transacoes', '' + ic('receipt') + '', 'Transações'],
    ['fixos', '' + ic('calendar') + '', 'Gastos Fixos'],
    p === 'casa' && ['casamento', '' + ic('rings') + '', 'Casamento'],
    ['cartoes', '' + ic('credit-card') + '', 'Cartões'],
    ['caixinhas', '' + ic('piggy-bank') + '', 'Caixinhas'],
    p !== 'casa' && ['ganhos', '' + ic('handshake') + '', 'Ganhos e Repasse'],
    p === 'thais' && ['freela', '' + ic('laptop') + '', 'Freelancer'],
    ['relatorio', '' + ic('printer') + '', 'Relatório PDF'],
    ['perfil', '' + ic('settings') + '', 'Perfil e ajustes'],
  ].filter(Boolean);
}

function render() {
  const p = UI.profile;
  document.body.dataset.theme = p;
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = { thais: '#e48aa6', romulo: '#78a9de', casa: '#7fb89a' }[p];
  if (!LS.get('household', '') && !LS.get('welcomed', false) && Sync.cfg().url) { $('#app').innerHTML = welcomeScreen(); return; }
  if (PROFILES[p].private && !isOpen(p)) { $('#app').innerHTML = lockScreen(p); return; }
  if (p === 'casa' && kvGet('casa', 'casaPin', null) && !UI.casaOk) { $('#app').innerHTML = lockScreen('casa'); return; }
  const items = navItems(p);
  if (!items.some(i => i[0] === UI.view)) UI.view = 'dashboard';
  const title = items.find(i => i[0] === UI.view)[2];
  const showMonth = !['perfil', 'relatorio'].includes(UI.view);
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><img class="brand-logo" src="img/icon-64.png?v=3" alt=""> Nossas Finanças</div>
      ${items.map(([id, ic, label]) => `<button class="nav-item ${UI.view === id ? 'active' : ''}" data-act="nav" data-v="${id}"><span class="ic">${ic}</span>${label}</button>`).join('')}
      <div class="spacer"></div>
      <div class="small muted row" style="padding:0 12px"><span id="sync-dot" class="sync-dot"></span>${Sync.enabled() ? 'Sincronizado online' : 'Só neste aparelho'}</div>
      ${PROFILES[p].private ? `<button class="nav-item" data-act="lock-now"><span class="ic">${ic('lock')}</span>Bloquear perfil</button>` : ''}
    </aside>
    <main class="main">
      <div class="topbar">
        <h2 class="page-title">${title}</h2>
        ${switcherHTML()}
        ${showMonth ? monthPickerHTML() : ''}
      </div>
      ${!Sync.enabled() && Sync.cfg().url ? `<div class="confirm-banner row between wrap" style="margin-bottom:16px"><span>Os dados estão salvos só neste aparelho e não aparecem no celular do outro.</span><button class="btn sm" data-act="nav" data-v="perfil">Conectar online</button></div>` : ''}
      <div id="view">${VIEWS[UI.view](p)}</div>
    </main>
  </div>
  <nav class="bottom-nav">
    ${[['dashboard', 'house', 'Início'], ['transacoes', 'receipt', 'Transações'], ['__new', 'circle-plus', 'Novo'], ['graficos', 'chart-pie', 'Análises'], ['perfil', 'user', 'Perfil']].map(([v, icn, l]) => v === '__new'
      ? `<button class="${UI.fab ? 'active' : ''}" data-act="fab"><span class="ic">${ic(icn)}</span>${l}</button>`
      : `<button class="${UI.view === v && !UI.fab ? 'active' : ''}" data-act="nav" data-v="${v}"><span class="ic">${ic(icn)}</span>${l}</button>`).join('')}
  </nav>
  <button class="fab" data-act="fab" aria-label="Novo lançamento">${UI.fab ? '×' : '+'}</button>
  ${UI.fab ? `<div class="fab-scrim" data-act="fab"></div><div class="fab-menu"><button data-act="new-tx">${ic('pen-line')} Novo gasto</button><button data-act="new-tx" data-type="receita">${ic('coins')} Nova receita</button>${p !== 'casa' ? '<button data-act="new-tx" data-type="transferencia">' + ic('house-heart') + ' Transferir para a Casa</button>' : ''}${p === 'casa' ? `<button data-act="fab-wed">${ic('rings')} Novo gasto casamento</button>` : ''}</div>` : ''}`;
  Sync.setStatus(Sync.status);
}

function switcherHTML() {
  return `<div class="switcher">${['thais', 'casa', 'romulo'].map(id => {
    const pr = PROFILES[id];
    return `<button class="${UI.profile === id ? 'active' : ''}" data-act="switch" data-p="${id}"><span class="avatar ${id}">${id === 'casa' ? '' + ic('house-heart') + '' : pr.short}</span>${pr.name}${pr.private && !isOpen(id) ? ' <span class="lock-badge">' + ic('lock') + '</span>' : ''}</button>`;
  }).join('')}</div>`;
}
function monthPickerHTML() {
  return `<div class="month-picker"><button data-act="month" data-d="-1" aria-label="Mês anterior">‹</button><span>${monthTitle(UI.month)}</span><button data-act="month" data-d="1" aria-label="Próximo mês">›</button></div>`;
}

/* ---------------- boas-vindas (liga o aparelho à nuvem) ---------------- */
function welcomeScreen() {
  return `<div class="lock-screen"><div class="lock-card" style="max-width:420px">
    <img src="img/icon-192.png" alt="" style="width:96px;height:96px;border-radius:26px;margin:0 auto 14px;display:block;box-shadow:var(--shadow)">
    <h2>Bem-vindos ao Nossas Finanças</h2>
    <p class="muted">Para os dados ficarem salvos na nuvem e aparecerem nos dois celulares, conecte este aparelho à casa de vocês.</p>
    <div class="stack" style="margin-top:22px;text-align:left">
      <button class="btn block" data-act="welcome-create">É a primeira vez: criar a nossa casa online</button>
      <button class="btn ghost block" data-act="welcome-join">Já criamos: usar o link de convite</button>
      <button class="btn line block" data-act="welcome-skip">Agora não (salvar só neste aparelho)</button>
    </div>
    <p class="small muted" style="margin-top:18px">Se vocês já criaram a casa em outro aparelho, abra lá <b>Perfil e ajustes</b>, toque em <b>Copiar</b> no link de convite e abra o link aqui.</p>
  </div></div>`;
}

/* ---------------- tela de PIN ---------------- */
function lockScreen(p) {
  const pr = PROFILES[p];
  let title, sub;
  if (p === 'casa') { title = 'Nossa Casa'; sub = 'Digite o PIN da casa'; }
  else if (!hasPin(p)) {
    UI.pinStage = UI.pinStage === 'create2' ? 'create2' : 'create1';
    title = `Olá, ${pr.name}!`;
    sub = UI.pinStage === 'create1' ? 'Crie um PIN de 4 dígitos para proteger seu perfil' : 'Confirme o PIN';
  } else { UI.pinStage = 'enter'; title = pr.name; sub = 'Digite seu PIN para desbloquear'; }
  const dots = [0, 1, 2, 3].map(i => `<i class="${i < UI.pin.length ? 'on' : ''}"></i>`).join('');
  return `<div class="lock-screen"><div class="lock-card">
    <div style="margin-bottom:22px">${switcherHTML()}</div>
    <div class="lock-ic">${UI.pinBusy ? '' + ic('hourglass') + '' : '' + ic('lock') + ''}</div>
    <h2>${esc(title)}</h2><p class="muted">${sub}</p>
    <div class="pin-dots" id="pin-dots">${dots}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="pin" data-k="${n}">${n}</button>`).join('')}
      <button class="plain" data-act="${p === 'casa' ? 'switch' : 'pin-forgot'}" data-p="thais">${p === 'casa' ? '' : (hasPin(p) ? 'Esqueci' : '')}</button>
      <button data-act="pin" data-k="0">0</button>
      <button class="plain" data-act="pin" data-k="del">${ic('delete')}</button></div>
    <p class="small muted" style="margin-top:22px">${p === 'casa' ? '' : 'Seus dados ficam criptografados com este PIN. Ninguém, nem o outro perfil, consegue lê-los sem ele.'}</p>
  </div></div>`;
}
async function pinKey(k) {
  if (UI.pinBusy) return;
  if (k === 'del') UI.pin = UI.pin.slice(0, -1); else if (UI.pin.length < 4) UI.pin += k;
  render();
  if (UI.pin.length < 4) return;
  const p = UI.profile, pin = UI.pin;
  const fail = () => { UI.pin = ''; render(); $('#pin-dots')?.classList.add('shake'); };
  if (p === 'casa') {
    if (await sha('casa:' + pin) === kvGet('casa', 'casaPin')) { UI.casaOk = true; UI.pin = ''; render(); } else fail();
    return;
  }
  if (UI.pinStage === 'create1') { UI.pinFirst = pin; UI.pin = ''; UI.pinStage = 'create2'; render(); return; }
  if (UI.pinStage === 'create2') {
    if (pin !== UI.pinFirst) { UI.pinStage = 'create1'; UI.pinFirst = ''; toast('Os PINs não conferem. Tente de novo.'); fail(); return; }
    UI.pinBusy = true; render();
    await createPin(p, pin);
    UI.pinBusy = false; UI.pin = ''; UI.pinStage = null; UI.lastActive = Date.now(); toast('Perfil protegido!'); render(); return;
  }
  UI.pinBusy = true; render();
  const ok = await unlock(p, pin);
  UI.pinBusy = false;
  if (ok) { UI.pin = ''; UI.lastActive = Date.now(); render(); Sync.schedule(100); } else fail();
}

async function switchProfile(p) {
  if (p === UI.profile) return;
  // os perfis continuam abertos até 3 minutos sem uso (ou até tocar em "Bloquear perfil")
  UI.profile = p; UI.pin = ''; UI.pinStage = null; UI.fab = false; LS.set('profile', p);
  render();
}
setInterval(async () => {
  if (Date.now() - UI.lastActive <= LOCK_AFTER_MS) return;
  const open = PEOPLE.filter(isOpen);
  if (!open.length && !UI.casaOk) return;
  const showing = open.includes(UI.profile) || (UI.profile === 'casa' && UI.casaOk && kvGet('casa', 'casaPin', null));
  for (const p of open) await lock(p);
  UI.casaOk = false;
  if (showing) { $('#modal-root').innerHTML = ''; render(); toast('Perfil bloqueado por inatividade'); } else render();
}, 10000);
['pointerdown', 'keydown', 'scroll'].forEach(ev => document.addEventListener(ev, () => { UI.lastActive = Date.now(); }, { passive: true }));

/* ---------------- pedaços reutilizáveis ---------------- */
function txRow(t) {
  const c = findCat(t.category);
  const isInc = t.type === 'receita';
  const title = t.desc || findStore(t.store)?.name || t.store || c.name;
  return `<div class="tx" data-act="edit-tx" data-id="${t.id}" data-p="${t._p || UI.profile}">
    ${logoHTML(t)}
    <div class="grow"><div class="ellipsis" style="font-weight:600">${esc(title)}</div>
      <div class="meta"><span>${dateBR(t.date)}</span><span style="color:${c.color}">· ${esc(c.name)}</span>${t.payment ? `<span>· ${esc(paymentLabel(t.payment))}</span>` : ''}${t.inst ? `<span class="pill pend" style="padding:1px 7px">${t.inst.k}/${t.inst.n}</span>` : ''}${t.type === 'receita' && t.proportional === false && UI.profile !== 'casa' ? '<span>· fora da divisão</span>' : ''}${t.from ? `<span>· de ${PROFILES[t.from].name}</span>` : ''}${t.split?.length ? `<span>· dividido com ${esc(t.split.map(s => s.name).join(', '))}</span>` : ''}${t.receipts?.length ? `<span title="Tem comprovante" style="display:inline-flex">${ic('paperclip', 13)}</span>` : ''}</div></div>
    <div class="amt num ${isInc ? 'pos' : ''}">${isInc ? '+' : '−'} ${money(t.amount)}</div></div>`;
}
function txList(txs, { group = true, empty = 'Nenhum lançamento neste mês.' } = {}) {
  if (!txs.length) return `<div class="empty"><div class="e-ic">${ic('sprout')}</div>${empty}</div>`;
  const sorted = [...txs].sort((a, b) => (b.date + b.updatedAt).localeCompare(a.date + a.updatedAt));
  if (!group) return `<div class="list">${sorted.map(txRow).join('')}</div>`;
  let last = '', out = '';
  for (const t of sorted) { if (t.date !== last) { out += `<div class="day-head">${dayLabel(t.date)}</div>`; last = t.date; } out += txRow(t); }
  return `<div class="list">${out}</div>`;
}
const catIc = c => `<span class="cat-ic" style="background:${c.color}22">${ic(c.icon, 19)}</span>`;

/* ---------------- telas ---------------- */
const VIEWS = {
  dashboard(p) {
    const ym = UI.month, txs = monthTx(p, ym), t = monthTotals(txs);
    const bal = profileBalance(p), boxes = boxesTotal(p);
    const cats = byCategory(txs).filter(c => !c.internal);
    const maxCat = Math.max(...cats.map(c => c.value), 1);
    const sc = [
      ['cartoes', '' + ic('credit-card') + '', 'Cartões de Crédito'],
      ['fixos', '' + ic('calendar') + '', 'Gastos Fixos', p === 'casa'],
      p === 'casa' && ['casamento', '' + ic('rings') + '', 'Casamento'],
      ['graficos', '' + ic('chart-column') + '', 'Despesas por Categoria'],
      ['caixinhas', '' + ic('piggy-bank') + '', 'Caixinhas'],
      p !== 'casa' && ['ganhos', '' + ic('handshake') + '', 'Meus Ganhos e Repasse', true],
      p === 'thais' && ['freela', '' + ic('laptop') + '', 'Freelancer'],
      ['transacoes', '' + ic('receipt') + '', 'Extrato'],
    ].filter(Boolean);
    return `
    <div class="grid g3">
      <div class="card hero"><div class="label">Saldo atual em conta · ${esc(PROFILES[p].name)}</div><div class="big num">${money(bal)}</div>
        <div class="small" style="opacity:.9;margin-top:10px">Atualizado ${dateBR(todayISO())}</div></div>
      <div class="card stat"><div class="label"><span class="dot-ic">${ic('arrow-up-right')}</span>Receitas do mês</div><div class="val num pos">${money(t.inc)}</div>
        <div class="sub">${ic('piggy-bank')} Caixinhas: <b class="num">${money(boxes)}</b></div></div>
      <div class="card stat"><div class="label"><span class="dot-ic">${ic('arrow-down-right')}</span>Despesas do mês</div><div class="val num neg">${money(t.exp)}</div>
        <div class="sub">Resultado: <b class="num ${t.inc - t.exp >= 0 ? 'pos' : 'neg'}">${money(t.inc - t.exp)}</b></div></div>
    </div>
    <div class="section"><div class="shortcuts">${sc.map(([v, ic, l, f]) => `<button class="shortcut ${f ? 'featured' : ''}" data-act="nav" data-v="${v}"><span class="ic">${ic}</span><b>${l}</b></button>`).join('')}</div></div>
    ${p === 'casa' ? casaDashExtras(ym) : personalDashExtras(p, ym)}
    ${splitBoard(p)}
    <div class="grid g2 section">
      <div class="card"><div class="card-title"><h3>Gastos por categoria</h3><button class="btn sm ghost" data-act="nav" data-v="graficos">Ver gráficos</button></div>
        ${cats.length ? `<div class="stack">${cats.slice(0, 6).map(c => `<div><div class="row between small"><span class="row">${catIc(c)}<b>${esc(c.name)}</b></span><b class="num">${money(c.value)}</b></div><div class="bar" style="margin-top:8px"><i style="width:${c.value / maxCat * 100}%;background:${c.color}"></i></div></div>`).join('')}</div>` : '<div class="empty"><div class="e-ic">' + ic('chart-pie') + '</div>Sem despesas neste mês ainda.</div>'}
      </div>
      <div class="card"><div class="card-title"><h3>Últimos lançamentos</h3><button class="btn sm ghost" data-act="nav" data-v="transacoes">Ver todos</button></div>
        ${txList(txs.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6), { group: false, empty: 'Toque no + para lançar o primeiro gasto.' })}</div>
    </div>`;
  },

  transacoes(p) {
    let txs = UI.allTx ? all(p, 'tx') : monthTx(p, UI.month);
    if (UI.ftype !== 'all') txs = txs.filter(t => t.type === UI.ftype);
    if (UI.q) { const q = UI.q.toLowerCase(); txs = txs.filter(t => [t.desc, t.store, findStore(t.store)?.name, findCat(t.category).name, paymentLabel(t.payment)].join(' ').toLowerCase().includes(q)); }
    const t = monthTotals(txs);
    return `<div class="card">
      <div class="row wrap" style="margin-bottom:10px">
        <button class="chip ${UI.allTx ? 'active' : ''}" data-act="all-tx">${UI.allTx ? '' + ic('check') + ' Todos os meses' : 'Todos os meses'}</button>
        <input class="input grow" style="min-width:200px" placeholder="Buscar loja, categoria, cartão…" value="${esc(UI.q)}" data-input="q">
        <div class="seg" style="min-width:min(280px,100%)">${[['all', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas']].map(([k, l]) => `<button class="${UI.ftype === k ? 'active' : ''}" data-act="ftype" data-k="${k}">${l}</button>`).join('')}</div>
      </div>
      <div class="row small muted" style="gap:18px;padding:4px 6px"><span>Entradas <b class="pos num">${money(t.inc)}</b></span><span>Saídas <b class="neg num">${money(t.exp)}</b></span><span>${txs.length} lançamento(s)${UI.allTx ? ' · todos os meses' : ''}</span></div>
      ${txList(txs)}</div>`;
  },

  graficos(p) {
    const ym = UI.month, txs = monthTx(p, ym);
    const cats = byCategory(txs).filter(c => !c.internal);
    const exps = txs.filter(t => t.type === 'despesa' && !findCat(t.category).internal).sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
    const months = Array.from({ length: 12 }, (_, i) => addMonths(ym, i - 11));
    const inc = months.map(m => monthTotals(monthTx(p, m).filter(t => !findCat(t.category).internal || p === 'casa')).inc);
    const exp = months.map(m => monthTotals(monthTx(p, m)).exp);
    const budgetRows = expCats(p).filter(c => !c.hidden).map(c => ({ ...c, budget: Number(kvGet(p, 'budget:' + c.id, 0)), actual: cats.find(x => x.id === c.id)?.value || 0 })).filter(r => r.budget > 0 || r.actual > 0);
    return `
    <div class="card"><div class="card-title"><h3>Gastos por Categoria</h3><span class="muted small">${monthLabel(ym)}</span></div>
      <div class="donut-layout">${donutChart(cats, { thickness: 46, empty: true })}
      ${cats.length ? `<div class="legend">${cats.map(c => `<div class="legend-item"><span class="legend-dot" style="background:${c.color}"></span><span class="grow ellipsis">${esc(c.name)}</span><b class="num">${money(c.value)}</b></div>`).join('')}</div>` : '<div class="empty">Sem despesas neste mês.</div>'}</div></div>
    <div class="card section"><div class="card-title"><h3>Detalhamento de Gastos</h3><span class="muted small">${exps.length} gasto(s) · ${money(sum(exps, t => t.amount))}</span></div>
      ${exps.length ? exps.map(t => { const c = findCat(t.category); const st = t.store && findStore(t.store); return `<div class="detail-row" data-act="edit-tx" data-id="${t.id}" data-p="${p}">
        <span class="sq-ic" style="background:${c.color}1f">${st || t.store ? logoHTML(t) : ic(c.icon, 22)}</span>
        <div class="grow" style="min-width:0"><div class="nm ellipsis">${esc(t.desc || st?.name || t.store || c.name)}</div><div class="ct">${esc(c.name)}${t.inst ? ` · parcela ${t.inst.k}/${t.inst.n}` : ''}</div></div>
        <div class="vl num">${money(t.amount)}</div></div>`; }).join('') : '<div class="empty"><div class="e-ic">' + ic('receipt') + '</div>Nenhum gasto neste mês.</div>'}</div>
    ${p === 'casa' ? `<div class="card section"><div class="card-title"><h3>Contribuição do mês</h3><span class="muted small">cota proporcional × transferido/pago</span></div>${contributionChart(ym)}</div>` : ''}
    <div class="card section"><div class="card-title"><h3>Orçado × Realizado</h3><button class="btn sm ghost" data-act="budgets">Editar orçamento</button></div>${budgetBars(budgetRows)}</div>
    <div class="card section"><div class="card-title"><h3>Evolução dos últimos 12 meses</h3></div>
      ${barChart(months, [{ name: 'Receitas', color: '#3DB46D', values: inc }, { name: 'Despesas', color: '#E8505B', values: exp }])}</div>`;
  },

  fixos(p) {
    const ym = UI.month, G0 = fixedGroups(p);
    const fixed = all(p, 'fixed').filter(f => fixedActiveIn(f, ym));
    const st = fixed.map(f => ({ f, ...fixedStatus(f, ym) }));
    const paid = sum(st.filter(s => s.s === 'pago'), s => s.tx.amount), total = sum(fixed, f => f.amount);
    const food = p !== 'casa' ? [] : monthTx('casa', ym).filter(t => t.type === 'despesa' && t.category === 'alimentacao');
    const foodBy = FOOD_SUBS.map(s => ({ s, v: sum(food.filter(t => (t.sub || 'Supermercado') === s), t => t.amount) }));
    const groups = Object.entries(G0).map(([g, G]) => {
      const rows = st.filter(x => (G0[x.f.group] ? x.f.group : 'outros') === g);
      return `<div class="card"><div class="card-title"><h3 class="row" style="gap:8px">${ic(G.icon, 19)} ${G.name}</h3><button class="btn sm ghost" data-act="fixed-new" data-g="${g}">+ Adicionar</button></div>
        ${rows.length ? rows.map(fixedRow).join('') : `<div class="small muted" style="padding:6px 0 4px">Sugestões: ${G.suggestions.map(s => `<button class="chip" style="margin:3px" data-act="fixed-new" data-g="${g}" data-name="${s}">+ ${s}</button>`).join('')}</div>`}</div>`;
    }).join('');
    return `
    <div class="grid g3">
      <div class="card hero"><div class="label">Gastos fixos de ${MONTHS[Number(ym.slice(5)) - 1]}</div><div class="big num">${money(total)}</div>
        <div class="small" style="margin-top:10px;opacity:.9">${st.filter(s => s.s === 'pago').length} de ${st.length} contas pagas</div></div>
      <div class="card stat"><div class="label"><span class="dot-ic">${ic('check')}</span>Pago</div><div class="val num pos">${money(paid)}</div><div class="sub">${st.filter(s => s.s === 'atrasado').length ? `<span class="pill late">${st.filter(s => s.s === 'atrasado').length} atrasada(s)</span>` : 'Nenhuma em atraso'}</div></div>
      <div class="card stat"><div class="label"><span class="dot-ic">${ic('hourglass')}</span>Pendente</div><div class="val num" style="color:#a87412">${money(sum(st.filter(s => s.s !== 'pago'), s => fixedMyShare(s.f)))}</div><div class="sub">${st.some(s => s.s !== 'pago' && s.f.split?.length) ? 'só a sua parte das contas divididas' : 'até o fim do mês'}</div></div>
    </div>
    ${splitBoard(p)}
    ${p !== 'casa' ? '' : `<div class="card soft section"><div class="card-title"><h3>${ic('shopping-cart')} Alimentação da casa em ${MONTHS[Number(ym.slice(5)) - 1]}</h3><b class="num" style="font-size:1.3rem">${money(sum(food, t => t.amount))}</b></div>
      <div class="grid auto" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${foodBy.map(f => `<div class="card" style="padding:14px;box-shadow:none"><div class="small muted">${f.s}</div><b class="num">${money(f.v)}</b></div>`).join('')}</div></div>`}
    <div class="grid g2 section">${groups}</div>`;
  },

  cartoes(p) {
    const ym = UI.month;
    const cards = all('casa', 'cards').filter(c => c.owner === p);
    const sources = [p];
    return `<div class="grid g2">${cards.map(c => {
      const items = sources.flatMap(s => all(s, 'tx').filter(t => t.payment === c.id && t.invoice === ym).map(t => ({ ...t, _p: s })));
      const tot = sum(items, t => t.amount);
      const open = sources.flatMap(s => all(s, 'tx').filter(t => t.payment === c.id && t.invoice && t.invoice >= curMonth()));
      const used = sum(open, t => t.amount);
      return `<div class="stack">
        <div class="ccard ${c.owner}"><div class="row between"><span class="cname">${esc(c.name)}</span><span class="small" style="opacity:.9">${esc(c.bank || '')}</span></div>
          <div class="chip-ic"></div>
          <div class="row between"><span class="cnum">•••• ${esc(c.last4 || '0000')}</span><span class="small">fecha dia ${c.closingDay} · vence dia ${c.dueDay}</span></div></div>
        <div class="card"><div class="card-title"><div><h3>Fatura de ${MONTHS[Number(ym.slice(5)) - 1]}</h3><div class="small muted">vence ${dateBR(dueDateOf(c, ym))}</div></div><b class="num" style="font-size:1.3rem">${money(tot)}</b></div>
          ${c.limit ? `<div class="small muted row between"><span>Limite usado</span><span class="num">${money(used)} de ${money(c.limit)}</span></div><div class="bar" style="margin:6px 0 10px"><i style="width:${Math.min(used / c.limit * 100, 100)}%"></i></div>` : ''}
          ${txList(items, { group: false, empty: 'Nenhuma compra nesta fatura.' })}
          <div class="row wrap" style="margin-top:10px"><button class="btn sm" data-act="inv-import" data-id="${c.id}">${ic('file-up', 16)} Importar fatura (PDF)</button><button class="btn sm line" data-act="card-edit" data-id="${c.id}">Editar cartão</button></div></div></div>`;
    }).join('')}</div>
    <div class="section"><button class="btn ghost" data-act="card-edit">+ Novo cartão</button></div>`;
  },

  caixinhas(p) {
    const ym = UI.month, boxes = all(p, 'boxes');
    return `<div class="grid g2">
      <div class="card hero"><div class="label">Total guardado em caixinhas</div><div class="big num">${money(boxesTotal(p))}</div><div class="small" style="opacity:.9;margin-top:10px">Rendimento em ${MONTHS[Number(ym.slice(5)) - 1]}: <b>${money(boxYield(p, ym))}</b></div></div>
      <div class="card"><h3>Como funciona</h3><p class="small muted">“Guardar” tira do saldo em conta e coloca na caixinha. “Resgatar” devolve para o saldo. Use “Rendimento” para registrar o que a aplicação rendeu.</p><button class="btn" data-act="box-edit">+ Nova caixinha</button></div>
    </div>
    <div class="grid auto section">${boxes.length ? boxes.map(b => {
      const bal = boxBalance(p, b.id); const prog = b.goal ? Math.min(bal / b.goal * 100, 100) : 0;
      return `<div class="card box-card"><div class="row between"><span class="row"><span class="cat-ic" style="background:var(--c-100)">${ic(EMOJI_IC[b.icon] || b.icon || 'piggy-bank', 19)}</span><b>${esc(b.name)}</b></span><button class="icon-btn" data-act="box-edit" data-id="${b.id}" aria-label="Editar">${ic('pencil')}</button></div>
        <div class="num" style="font-size:1.5rem;font-weight:700;margin-top:12px">${money(bal)}</div>
        <div class="goal"><span>Meta ${b.goal ? money(b.goal) : '—'}</span><span>${b.goal ? pct(prog) : ''}</span></div>
        <div class="bar"><i style="width:${prog}%"></i></div>
        <div class="row" style="margin-top:14px"><button class="btn sm grow" data-act="box-move" data-id="${b.id}" data-k="guardar">Guardar</button><button class="btn sm ghost grow" data-act="box-move" data-id="${b.id}" data-k="resgatar">Resgatar</button><button class="btn sm line" data-act="box-move" data-id="${b.id}" data-k="rendimento" title="Registrar rendimento">${ic('trending-up')}</button></div></div>`;
    }).join('') : `<div class="card"><div class="empty"><div class="e-ic">${ic('piggy-bank')}</div>Crie sua primeira caixinha.<br><div class="chips" style="justify-content:center;margin-top:12px">${(p === 'casa' ? ['Reserva de Emergência', 'Viagem', 'Reforma/Móveis', 'Amortização do Financiamento'] : ['Reserva de Emergência', 'Viagem', 'Curso', 'Presentes']).map(n => `<button class="chip" data-act="box-edit" data-name="${n}">+ ${n}</button>`).join('')}</div></div></div>`}</div>`;
  },

  ganhos(p) {
    const ym = UI.month, sp = splitFor(ym);
    const mine = all(p, 'tx').filter(t => t.type === 'receita' && !findCat(t.category).internal && txMonth(t) === ym && !t.source);
    const prop = personalIncome(p, ym, true), allInc = personalIncome(p, ym, false);
    const done = kvGet('casa', `settle:${p}:${ym}`, null);
    const owe = sp.owe[p], sent = contributed(p, ym).transfers, left = round2(owe - sent);
    const other = PEOPLE.find(x => x !== p);
    return `<div class="grid g2">
      <div class="card hero"><div class="label">Status de ${MONTHS[Number(ym.slice(5)) - 1]}</div>
        <div class="row between" style="margin-top:10px"><span>Sua renda no mês</span><b class="num">${money(allInc)}</b></div>
        <div class="row between" style="margin-top:6px"><span>Entra na divisão</span><b class="num">${money(prop)}</b></div>
        <div class="row between" style="margin-top:6px"><span>Sua fatia proporcional</span><b class="num">${pct(sp.share[p] * 100)}</b></div>
        <div class="row between" style="margin-top:6px"><span>Total da casa no mês</span><b class="num">${money(sp.house)}</b></div>
        <div style="border-top:1px solid rgba(255,255,255,.35);margin:14px 0 10px"></div>
        <div class="label">Valor a transferir para Nossa Casa</div><div class="big num">${money(owe)}</div>
        <div class="small" style="opacity:.95;margin-top:4px">Já transferido: ${money(sent)} · Sobra livre para você: <b>${money(allInc - owe)}</b></div>
        <div style="margin-top:14px">${done ? `<span class="pill ok" style="background:#fff">${ic('check')} Acerto concluído em ${dateBR(done.date)}</span>` : `<button class="btn" style="background:#fff;color:var(--c-700)" data-act="settle" ${left <= 0 ? 'disabled' : ''}>Confirmar transferência para Nossa Casa${left > 0 && sent > 0 ? ` (${money(left)})` : ''}</button>`}</div>
      </div>
      <div class="card"><h3>Como a divisão é calculada</h3>
        <p class="small muted">A conta usa a soma de tudo que cada um recebeu no mês (salário, horas extras, freelas…), e não cada recebimento separado. ${esc(PROFILES[other].name)} vê só o seu total, nunca as fontes.</p>
        <div class="formula">
          <div class="row between"><span>Sua renda total no mês</span><b class="num">${money(sp.inc[p])}</b></div>
          <div class="row between"><span>Renda total de ${esc(PROFILES[other].name)}</span><b class="num">${money(sp.inc[other])}</b></div>
          <div class="row between"><span>Renda total do casal</span><b class="num">${money(sp.total)}</b></div>
          <div class="row between" style="margin-top:6px"><span>Sua parte da renda do casal</span><b class="num">${money(sp.inc[p])} ÷ ${money(sp.total)} = ${pct(sp.share[p] * 100)}</b></div>
          <div class="row between"><span>Total da casa ${kvGet('casa', 'houseBudget', null) ? '(definido)' : '(fixos + orçamento)'}</span><b class="num">${money(sp.house)}</b></div>
          <div class="row between" style="margin-top:6px;border-top:1px solid var(--line);padding-top:8px"><span><b>Seu repasse</b> = ${pct(sp.share[p] * 100)} de ${money(sp.house)}</span><b class="num">${money(owe)}</b></div>
          ${sp.total > 0 && sp.house > 0 ? `<div class="small muted" style="margin-top:6px">Na prática, cada um paga ${pct(sp.house / sp.total * 100)} da própria renda total.</div>` : ''}
        </div>
        <button class="btn sm ghost" style="margin-top:12px" data-act="house-total">Ajustar total da casa</button>
        ${sp.total === 0 ? '<p class="small muted">Enquanto ninguém lança renda no mês, a divisão fica 50/50.</p>' : sp.inc[other] === 0 ? `<p class="small muted">${esc(PROFILES[other].name)} ainda não lançou a renda deste mês; quando lançar, os percentuais se ajustam.</p>` : ''}</div>
    </div>
    ${incomeSourcesHTML(p, ym)}
    <div class="card section"><div class="card-title"><h3>Outros ganhos de ${MONTHS[Number(ym.slice(5)) - 1]}</h3><button class="btn sm" data-act="new-tx" data-type="receita">+ Novo ganho</button></div>
      ${mine.length ? `<div class="list">${mine.map(t => `<div class="row" style="border-bottom:1px solid var(--line);padding:10px 4px">${catIc(findCat(t.category))}<div class="grow" data-act="edit-tx" data-id="${t.id}" style="cursor:pointer"><b>${esc(t.desc || findCat(t.category).name)}</b><div class="small muted">${dateBR(t.date)} · ${findCat(t.category).name}</div></div>
        <label class="row small muted" style="gap:8px">Divisão<span class="switch"><input type="checkbox" data-act="toggle-prop" data-id="${t.id}" ${t.proportional !== false ? 'checked' : ''}><i></i></span></label><b class="num pos" style="min-width:110px;text-align:right">${money(t.amount)}</b></div>`).join('')}</div>` : '<div class="empty">Comissões, presentes em dinheiro e outros extras do mês aparecem aqui.</div>'}</div>`;
  },

  relatorio(p) { return reportView(p); },

  perfil(p) {
    const c = Sync.cfg();
    return `<div class="grid g2">
      <div class="card"><h3>Perfis</h3><p class="small muted">Troque de perfil no topo da tela. Ao sair de um perfil pessoal ele é bloqueado, e também depois de 3 minutos sem uso.</p>
        <div class="stack">${['thais', 'casa', 'romulo'].map(id => `<button class="nav-item ${UI.profile === id ? 'active' : ''}" data-act="switch" data-p="${id}"><span class="avatar ${id}">${id === 'casa' ? '' + ic('house-heart') + '' : PROFILES[id].short}</span>${PROFILES[id].name}<span class="grow"></span><span class="small muted">${PROFILES[id].private ? (hasPin(id) ? '' + ic('lock') + ' PIN' : 'sem PIN') : (kvGet('casa', 'casaPin', null) ? '' + ic('lock') + ' PIN da casa' : 'acesso livre')}</span></button>`).join('')}</div>
        <div class="row wrap" style="margin-top:14px">
          ${PROFILES[p].private ? '<button class="btn sm" data-act="pin-change">Trocar meu PIN</button><button class="btn sm line" data-act="lock-now">' + ic('lock') + ' Bloquear agora</button>' : `<button class="btn sm" data-act="casa-pin">${kvGet('casa', 'casaPin', null) ? 'Trocar/remover PIN da casa' : 'Criar PIN da casa (opcional)'}</button>`}
        </div></div>
      <div class="card"><h3>Atalhos</h3><div class="shortcuts" style="margin-top:12px">${navItems(p).filter(i => !['dashboard', 'perfil'].includes(i[0])).map(([v, ic, l]) => `<button class="shortcut" data-act="nav" data-v="${v}"><span class="ic">${ic}</span><b>${l}</b></button>`).join('')}</div></div>
      <div class="card"><h3>Sincronização entre celulares</h3>
        <p class="small muted"><span id="sync-dot" class="sync-dot"></span> ${Sync.enabled() ? `Conectado. Última sincronização: ${Sync.lastAt ? new Date(Sync.lastAt).toLocaleTimeString('pt-BR') : '—'}` : 'Os dados estão só neste aparelho.'}${Sync.lastError ? `<br><span class="neg">${esc(Sync.lastError.slice(0, 160))}</span>` : ''}</p>
        ${c.url && c.key ? (c.household ? `<p class="small">Para conectar o outro celular, envie o link de convite:</p><div class="row"><input class="input grow" readonly value="${esc(inviteLink())}"><button class="btn sm" data-act="copy-invite">Copiar</button></div><div class="row wrap" style="margin-top:10px"><button class="btn sm line" data-act="sync-now">Sincronizar agora</button><button class="btn sm danger" data-act="sync-leave">Desconectar este aparelho</button></div>`
        : `<div class="row wrap"><button class="btn sm" data-act="sync-create">Criar a nossa casa online</button><button class="btn sm line" data-act="sync-join">Tenho um código</button></div>`)
        : '<p class="small">O servidor ainda não foi configurado.</p>'}
        <details style="margin-top:12px"><summary class="small muted">Configuração do servidor</summary>
          <div class="stack" style="margin-top:10px"><label class="field"><span>URL do Supabase</span><input class="input" data-cfg="sb_url" value="${esc(c.url)}" placeholder="https://xxxx.supabase.co"></label>
          <label class="field"><span>Chave anon public</span><input class="input" data-cfg="sb_key" value="${esc(c.key)}"></label>
          <button class="btn sm line" data-act="cfg-save">Salvar</button></div></details></div>
      ${categoriesCardHTML(p)}
      <div class="card"><div class="card-title"><h3>Lojas cadastradas</h3><button class="btn sm ghost" data-act="store-new">+ Criar nova loja</button></div>
        ${all('casa', 'stores').length ? `<div class="chips">${all('casa', 'stores').map(st => `<button class="chip" data-act="store-edit" data-id="${st.id}">${logoHTML({ store: st.id }, 'sm').replace('class="logo sm"', 'class="logo sm" style="width:22px;height:22px;border-radius:7px"')}${esc(st.name)}</button>`).join('')}</div>` : '<p class="small muted">Crie lojas com a logo de vocês para aparecerem nas transações.</p>'}</div>
      <div class="card"><h3>Backup</h3><p class="small muted">Baixe uma cópia de segurança. Os perfis pessoais continuam criptografados dentro dela.</p>
        <div class="row wrap"><button class="btn sm" data-act="backup">Baixar backup</button><label class="btn sm line">Restaurar backup<input type="file" accept="application/json" data-act="restore" hidden></label></div></div>
    </div>`;
  },
};

function casaDashExtras(ym) {
  const sp = splitFor(ym);
  const pend = all('casa', 'fixed').filter(f => fixedActiveIn(f, ym)).map(f => ({ f, ...fixedStatus(f, ym) })).filter(x => x.s !== 'pago').sort((a, b) => a.due.localeCompare(b.due));
  return `<div class="grid g2 section">
    <div class="card"><div class="card-title"><h3>Acerto do mês</h3><span class="muted small">casa: ${money(sp.house)}</span></div>
      ${PEOPLE.map(p => { const done = kvGet('casa', `settle:${p}:${ym}`, null); const c = contributed(p, ym).total; return `<div class="row" style="padding:8px 0"><span class="avatar ${p}">${PROFILES[p].short}</span><div class="grow"><b>${PROFILES[p].name}</b><div class="small muted">${pct(sp.share[p] * 100)} · cota ${money(sp.owe[p])}</div></div>${done ? '<span class="pill ok">' + ic('check') + ' acerto concluído</span>' : `<span class="pill pend">${money(c)} recebido</span>`}</div>`; }).join('')}
    </div>
    <div class="card"><div class="card-title"><h3>Contas a pagar</h3><button class="btn sm ghost" data-act="nav" data-v="fixos">Gastos fixos</button></div>
      ${pend.length ? pend.slice(0, 5).map(fixedRow).join('') : `<div class="empty"><div class="e-ic">${ic('circle-check')}</div>${all('casa', 'fixed').length ? 'Tudo pago neste mês!' : 'Cadastre as contas fixas da casa.'}</div>`}</div>
  </div>`;
}
function personalDashExtras(p, ym) {
  const sp = splitFor(ym), done = kvGet('casa', `settle:${p}:${ym}`, null);
  return `<div class="card soft section"><div class="row between wrap"><div><h3>${ic('handshake')} Repasse para Nossa Casa</h3><div class="small muted" style="margin-top:4px">Sua fatia: ${pct(sp.share[p] * 100)} · valor do mês: <b>${money(sp.owe[p])}</b></div></div>
    ${done ? '<span class="pill ok">' + ic('check') + ' Acerto concluído</span>' : '<button class="btn" data-act="nav" data-v="ganhos">Ver e confirmar</button>'}</div></div>`;
}
function splitBoard(p) {
  const open = splitOpen(p);
  const recent = all(p, 'tx').flatMap(t => (t.split || []).filter(s => s.paid && s.paidDate && s.paidDate.slice(0, 7) === UI.month).map(s => ({ s, t })));
  if (!open.length && !recent.length) return '';
  const by = {};
  open.forEach(x => { const k = x.s.name.trim().toUpperCase() || 'SEM NOME'; (by[k] = by[k] || []).push(x); });
  return `<div class="card section"><div class="card-title"><h3>${ic('handshake')} Quem me deve</h3><b class="num" style="color:#B7791F">${money(sum(open, x => x.s.amount))}</b></div>
    ${Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([name, xs]) => `<div class="owe-grp"><div class="row between"><b>${esc(xs[0].s.name)}</b><b class="num" style="color:#B7791F">${money(sum(xs, x => x.s.amount))}</b></div>
      ${xs.sort((a, b) => a.t.date.localeCompare(b.t.date)).map(x => `<div class="owe-row"><span class="small muted">${dateBR(x.t.date)}</span><span class="grow ellipsis small">${esc(x.t.desc || findCat(x.t.category).name)}</span><span class="num small">${money(x.s.amount)}</span><button class="btn sm" data-act="split-paid" data-t="${x.t.id}" data-s="${x.s.id}">Recebi</button></div>`).join('')}</div>`).join('') || '<div class="small muted">Ninguém te deve nada agora.</div>'}
    ${recent.length ? `<div class="small muted" style="margin-top:10px">Recebido em ${MONTHS[Number(UI.month.slice(5)) - 1]}: <b class="num" style="color:var(--ok)">${money(sum(recent, x => x.s.amount))}</b> · ${recent.map(x => `${esc(x.s.name)} <button class="link-btn" data-act="split-undo" data-t="${x.t.id}" data-s="${x.s.id}">desfazer</button>`).join(' · ')}</div>` : ''}</div>`;
}
const fixedMyShare = f => round2(Math.max(f.amount - sum(f.split || [], s => Number(s.amount) || 0), 0));
function fixedRow(x) {
  const { f } = x, ym = UI.month, n = fixedNumber(f, ym);
  const pill = x.s === 'pago' ? '<span class="pill ok">Pago</span>' : x.s === 'atrasado' ? '<span class="pill late">Atrasado</span>' : '<span class="pill pend">Pendente</span>';
  return `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)">
    ${logoHTML({ store: f.store, desc: f.name, category: f.category }, 'sm')}
    <div class="grow" data-act="fixed-edit" data-id="${f.id}" style="cursor:pointer"><b>${esc(f.name)}</b><div class="small muted">vence dia ${f.dueDay}${n ? ` · Parcela ${n}/${f.financing.total}` : ''}${f.split?.length ? ` · dividido com ${esc(f.split.map(s => s.name).join(', '))}` : ''}</div></div>
    <div style="text-align:right"><b class="num">${money(x.s === 'pago' ? x.tx.amount : fixedMyShare(f))}</b>${x.s !== 'pago' && f.split?.length ? `<div class="small muted num">sua parte de ${money(f.amount)}</div>` : ''}<div>${pill}</div></div>
    ${x.s === 'pago' ? `<button class="icon-btn" title="Desfazer pagamento" data-act="fixed-unpay" data-id="${f.id}">${ic('undo-2')}</button>` : `<button class="btn sm" data-act="fixed-pay" data-id="${f.id}">Pagar</button>`}</div>`;
}
function inviteLink() { return `${location.origin}${location.pathname}#casa=${Sync.cfg().household}`; }
