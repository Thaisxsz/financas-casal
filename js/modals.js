'use strict';
/* Janelas (lançamentos, voz, gastos fixos, cartões, caixinhas, ajustes) e ações. */

function openModal(html, { sm = false } = {}) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="overlay"><div class="modal ${sm ? 'sm' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  root.querySelector('.overlay').addEventListener('mousedown', e => { if (e.target.classList.contains('overlay')) closeModal(); });
  return root.querySelector('.modal');
}
function closeModal() { stopVoice(); $('#modal-root').innerHTML = ''; }
const modalHead = t => `<div class="modal-head"><h3>${t}</h3><button class="icon-btn" data-act="close" aria-label="Fechar">${ic('x')}</button></div>`;
function confirmModal(msg, okLabel, onOk, danger = true) {
  const m = openModal(`${modalHead('Confirmar')}<div class="modal-body"><p>${msg}</p></div><div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn ${danger ? 'danger' : ''}" id="cf-ok">${okLabel}</button></div>`, { sm: true });
  m.querySelector('#cf-ok').addEventListener('click', async () => { closeModal(); await onOk(); render(); });
}
const val = (m, sel) => m.querySelector(sel)?.value ?? '';

/* =================== lançamento =================== */
let F = null;
const defaultPayment = p => (p === 'casa' ? 'card_casa' : `card_${p}`);

function openTxForm(opts = {}) {
  const p = UI.profile;
  F = { editId: null, editP: null, type: opts.type || 'despesa', profile: p, amount: '', payment: defaultPayment(p), category: null, store: '', storeOther: '', desc: '', date: todayISO(), parcelado: false, fixed: false, n: 1, split: { on: false, list: [] }, sub: 'Supermercado', proportional: opts.proportional !== false, fromVoice: false, listening: false, source: opts.source || null };
  if (opts.category) F.category = opts.category;
  if (opts.desc) F.desc = opts.desc;
  F.receipts = [];
  if (opts.edit) {
    const t = opts.edit;
    F.receipts = [...(t.receipts || [])];
    F.split = { on: !!t.split?.length, list: (t.split || []).map(s => ({ ...s })) };
    Object.assign(F, { editId: t.id, editP: opts.p, type: t.link ? 'transferencia' : t.type, profile: opts.p, amount: String(t.amount).replace('.', ','), payment: t.payment || '', category: t.category, desc: t.desc || '', date: t.date, sub: t.sub || 'Supermercado', proportional: t.proportional !== false, inst: t.inst, link: t.link, source: t.source || null });
    if (t.store && !findStore(t.store)) { F.store = 'outra'; F.storeOther = t.store; } else F.store = t.store || '';
  }
  drawTxForm();
  if (opts.voice) setTimeout(startVoice, 150);
}

function drawTxForm() {
  const f = F, editing = !!f.editId, kind = f.type;
  const profs = editing ? [f.profile] : (UI.profile === 'casa' ? ['casa'] : [UI.profile, 'casa']);
  const cats = kind === 'receita' ? INC_CATS.filter(c => !c.hidden) : expCats(f.profile).filter(c => !c.hidden);
  if (kind !== 'transferencia' && !cats.some(c => c.id === f.category)) f.category = null;
  const title = editing ? 'Editar lançamento' : 'Novo lançamento';
  const html = `${modalHead(title)}<div class="modal-body stack">
    ${f.fromVoice ? '<div class="confirm-banner">' + ic('sparkles') + ' Preenchi os campos a partir do que você disse. Confira e toque em <b>Salvar</b>.</div>' : ''}
    ${editing && f.inst ? `<div class="confirm-banner">Esta é a parcela ${f.inst.k}/${f.inst.n}. As mudanças valem só para ela.</div>` : ''}
    ${moneyField('f-amount', f.amount, { big: true })}
    ${editing ? '' : `<div class="seg">${[['despesa', 'Despesa'], ['receita', 'Receita'], ...(UI.profile !== 'casa' ? [['transferencia', 'Transferência']] : [])].map(([k, l]) => `<button class="${kind === k ? 'active' : ''}" data-act="f-type" data-k="${k}">${l}</button>`).join('')}</div>`}
    ${kind === 'transferencia' ? `<div class="card soft small">De <b>${PROFILES[UI.profile].name}</b> para <b>Nossa Casa</b>. Fica registrado como saída aqui (Contribuição Casa) e entrada na Casa, sem duplicar o patrimônio.</div>` : `
    ${profs.length > 1 ? `<div><div class="small muted" style="font-weight:600;margin-bottom:6px">Perfil</div><div class="chips">${profs.map(p => `<button class="chip ${f.profile === p ? 'active' : ''}" data-act="f-prof" data-p="${p}"><span class="avatar ${p}" style="width:20px;height:20px;font-size:.6rem">${p === 'casa' ? '' + ic('house-heart') + '' : PROFILES[p].short}</span>${PROFILES[p].name}</button>`).join('')}</div></div>` : ''}
    <div><div class="row between" style="margin-bottom:6px"><span class="small muted" style="font-weight:600">Categoria</span>${kind === 'despesa' ? `<button type="button" class="btn sm ghost" data-act="f-catmode">${f.catEdit ? ic('check', 15) + ' Concluir' : ic('pencil', 15) + ' Editar categorias'}</button>` : ''}</div>
      ${f.catEdit ? '<div class="small muted" style="margin-bottom:8px">Toque numa categoria para mudar o nome, o ícone e a cor, ou para excluir.</div>' : ''}<div class="cat-grid">${cats.map(c => `<button class="cat-opt ${!f.catEdit && f.category === c.id ? 'active' : ''}" data-act="${f.catEdit ? 'f-catedit' : 'f-cat'}" data-c="${c.id}" ${f.catEdit ? 'style="border-style:dashed"' : ''}>${catIc(c)}${esc(c.name)}${f.catEdit ? ic('pencil', 13) : ''}</button>`).join('')}${kind === 'despesa' ? `<button class="cat-opt" data-act="f-newcat" style="border-style:dashed"><span class="cat-ic" style="background:#F2F4F7">${ic('plus', 19)}</span>Nova categoria</button>` : ''}</div></div>
    ${f.category === 'alimentacao' ? `<div class="chips">${FOOD_SUBS.map(s => `<button class="chip ${f.sub === s ? 'active' : ''}" data-act="f-sub" data-s="${s}">${s}</button>`).join('')}</div>` : ''}`}
    ${kind === 'despesa' ? `<div><div class="small muted" style="font-weight:600;margin-bottom:6px">Loja / estabelecimento</div><div class="chips">${allStores().filter(s => s.main || s.custom || s.id === f.store).map(s => `<button class="chip ${f.store === s.id ? 'active' : ''}" data-act="f-store" data-s="${s.id}">${logoHTML({ store: s.id }, 'sm').replace('class="logo sm"', 'class="logo sm" style="width:22px;height:22px;border-radius:7px"')}${esc(s.name)}</button>`).join('')}${f.store === 'outra' ? '<button class="chip active" data-act="f-store" data-s="outra">Outra loja</button>' : ''}<button class="chip" data-act="f-newstore" style="border-style:dashed">＋ Criar nova loja</button></div>
      ${f.store === 'outra' ? `<input class="input" id="f-store-other" style="margin-top:8px" placeholder="Nome da loja" value="${esc(f.storeOther)}">` : ''}</div>` : ''}
    ${kind === 'despesa' || kind === 'transferencia' ? `<label class="field"><span>Cartão / forma de pagamento</span><select class="input" id="f-pay">${paymentOptions(f.profile).filter(o => kind !== 'transferencia' || !o.owner).map(o => `<option value="${o.id}" ${f.payment === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>` : ''}
    <div class="fields"><label class="field"><span>Descrição</span><input class="input" id="f-desc" value="${esc(f.desc)}" placeholder="Opcional"></label>
      <label class="field"><span>Data${f.n > 1 ? ' da compra' : ''}</span><input class="input" type="date" id="f-date" value="${f.date}"></label></div>
    <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Comprovante de pagamento</div>${receiptsHTML(f.receipts, { p: f.profile })}</div>
    ${kind === 'receita' && f.profile !== 'casa' ? `<label class="row between card soft" style="padding:14px"><span><b>Entra na conta proporcional?</b><div class="small muted">Desligue para deixar este ganho 100% no seu pessoal.</div></span><span class="switch"><input type="checkbox" id="f-prop" ${f.proportional ? 'checked' : ''}><i></i></span></label>` : ''}
    ${kind === 'despesa' && !editing && cardById(f.payment) ? `<div class="card soft stack" style="padding:14px"><div class="fields"><label class="field"><span>Em quantas vezes?</span><select class="input" id="f-n">${Array.from({ length: 24 }, (_, i) => i + 1).map(i => `<option value="${i}" ${Number(f.n) === i ? 'selected' : ''}>${i}x${i === 1 ? ' (à vista)' : ''}</option>`).join('')}</select></label><div class="field"><span class="small muted" style="font-weight:600">Valor de cada parcela</span><div class="input num" id="f-per" style="background:#fff">${money(parseMoney(f.amount) / (f.n || 1))}</div></div></div><div class="small muted" id="f-inv"></div></div>` : ''}
    ${kind === 'despesa' && !editing && Number(f.n) <= 1 ? `<label class="row between card soft" style="padding:14px"><span><b>É um gasto fixo?</b><div class="small muted">Entra em Gastos fixos e volta todo mês, vencendo no dia ${Number((f.date || todayISO()).slice(8))}. Este lançamento já conta como pago neste mês.</div></span><span class="switch"><input type="checkbox" id="f-fixed" ${f.fixed ? 'checked' : ''}><i></i></span></label>` : ''}
    ${kind === 'despesa' ? splitEditorHTML('f', f.split, editing) : ''}
  </div>
  <div class="modal-foot">${editing ? '<button class="btn danger" data-act="f-delete" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" data-act="f-save">Salvar</button></div>`;
  const m = $('#modal-root .modal') ? (() => { const mm = $('#modal-root .modal'); const st = mm.scrollTop; mm.innerHTML = html; mm.scrollTop = st; return mm; })() : openModal(html);
  // campos de texto atualizam o estado sem redesenhar
  const bind = (id, k, fn) => m.querySelector(id)?.addEventListener('input', e => { F[k] = e.target.value; fn && fn(); });
  bind('#f-amount', 'amount', () => { updateInstHint(); const r = $('#f-left'); if (r) r.textContent = splitLeftText(F.split, parseMoney(F.amount)); }); bind('#f-desc', 'desc'); bind('#f-store-other', 'storeOther');
  m.querySelector('#f-date')?.addEventListener('change', e => { F.date = e.target.value; if (m.querySelector('#f-fixed')) drawTxForm(); else updateInstHint(); });
  m.querySelector('#f-pay')?.addEventListener('change', e => { const was = !!cardById(F.payment); F.payment = e.target.value; if (was !== !!cardById(F.payment)) { if (!cardById(F.payment)) F.n = 1; drawTxForm(); } else updateInstHint(); });
  m.querySelector('#f-n')?.addEventListener('change', e => { const was = F.n > 1; F.n = Math.max(1, Number(e.target.value) || 1); if (was !== F.n > 1) drawTxForm(); else updateInstHint(); });
  bindSplitEditor(m, 'f', F.split, () => parseMoney(F.amount), drawTxForm);
  m.querySelector('#f-fixed')?.addEventListener('change', e => { F.fixed = e.target.checked; });
  m.querySelector('#f-prop')?.addEventListener('change', e => { F.proportional = e.target.checked; });
  m.querySelector('#f-parc')?.addEventListener('change', e => { F.parcelado = e.target.checked; drawTxForm(); });
  m.querySelector('#voice-text')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); applyVoice(e.target.value); } });
  bindReceipts(m, F.profile, F.receipts, drawTxForm);
  updateInstHint();
}
function updateInstHint() {
  const per = $('#f-per'); if (per) per.textContent = money(parseMoney(F.amount) / (F.n || 1));
  const inv = $('#f-inv'); if (!inv) return;
  const card = cardById(F.payment);
  if (card && F.date && F.n <= 1) inv.textContent = `Entra na fatura de ${monthLabel(invoiceMonthFor(card, F.date))}.`;
  else if (card && F.date) { const first = invoiceMonthFor(card, F.date); inv.textContent = `1ª parcela na fatura de ${monthLabel(first)}, última em ${monthLabel(addMonths(first, F.n - 1))}.`; }
  else inv.textContent = 'As parcelas serão lançadas mês a mês a partir da data da compra.';
}

function saveTx() {
  const f = F, amount = parseMoney(f.amount);
  if (!(amount > 0)) { toast('Informe o valor'); $('#f-amount')?.focus(); return; }
  if (f.type !== 'transferencia' && !f.category) { toast('Escolha uma categoria'); return; }
  const store = f.store === 'outra' ? f.storeOther.trim() : f.store;
  if (f.editId) {
    const p = f.editP, t = { ...getItem(p, 'tx', f.editId) };
    Object.assign(t, { amount, desc: f.desc.trim(), date: f.date, receipts: [...f.receipts] });
    if (t.type === 'despesa' && !t.link) { const sp = cleanSplit(f.split, t.split); if (sp) t.split = sp; else delete t.split; }
    if (t.link) {
      put(p, 'tx', t);
      const other = p === 'casa' ? t.from : 'casa';
      if (isOpen(other)) { const o = all(other, 'tx').find(x => x.link === t.link); if (o) put(other, 'tx', { ...o, amount, date: f.date }); }
    } else {
      Object.assign(t, { category: f.category, store: f.type === 'despesa' ? store : t.store, sub: f.category === 'alimentacao' ? f.sub : undefined, proportional: f.type === 'receita' ? f.proportional : undefined });
      if (f.type === 'despesa') {
        const changedPay = t.payment !== f.payment; t.payment = f.payment;
        const card = cardById(f.payment);
        if (!t.inst) t.invoice = card ? invoiceMonthFor(card, f.date) : null;
        else if (changedPay) t.invoice = card ? (t.invoice || invoiceMonthFor(card, f.date)) : null;
      }
      put(p, 'tx', t);
    }
    closeModal(); toast('Lançamento atualizado'); render(); return;
  }
  if (f.type === 'transferencia') {
    createTransfer(UI.profile, amount, f.date, f.payment || 'pix', f.desc.trim());
    closeModal(); toast('Transferência registrada nos dois perfis'); render(); return;
  }
  const base = { type: f.type, amount, date: f.date, category: f.category, desc: f.desc.trim(), store: f.type === 'despesa' ? store : '', payment: f.type === 'despesa' ? f.payment : '', sub: f.category === 'alimentacao' ? f.sub : undefined, proportional: f.type === 'receita' && f.profile !== 'casa' ? f.proportional : undefined, source: f.type === 'receita' && f.profile !== 'casa' && f.source ? f.source : undefined, by: UI.profile, receipts: f.receipts.length ? [...f.receipts] : undefined, split: f.type === 'despesa' ? cleanSplit(f.split) : undefined };
  const n = f.type === 'despesa' && cardById(f.payment) ? Math.max(1, Math.min(48, Number(f.n) || 1)) : 1;
  if (f.type === 'despesa' && f.fixed && n === 1) {
    const GR = fixedGroups(f.profile), grp = Object.keys(GR).find(g => GR[g].cat === f.category) || 'outros';
    const fx = put(f.profile, 'fixed', { name: base.desc || findStore(store)?.name || store || findCat(f.category).name, group: grp, category: f.category, amount, dueDay: Number(f.date.slice(8)) || 10, store: findStore(store) ? store : '', start: f.date.slice(0, 7), ...(base.split ? { split: base.split.map(s => ({ id: uid(), name: s.name, amount: s.amount })) } : {}) });
    Object.assign(base, { fixedId: fx.id, fixedMonth: f.date.slice(0, 7) });
  }
  createTx(f.profile, base, n);
  if (f.receipts.length) rehomeReceipts(f.receipts, f.profile);
  closeModal(); toast(n > 1 ? `${n} parcelas lançadas` : base.fixedId ? 'Salvo e adicionado aos gastos fixos' : 'Lançamento salvo'); render();
}
function createTx(p, base, n = 1) {
  const card = base.type === 'despesa' ? cardById(base.payment) : null;
  const group = n > 1 ? uid() : null, per = round2(base.amount / n);
  for (let k = 1; k <= n; k++) {
    put(p, 'tx', {
      ...base, id: uid(),
      amount: k < n ? per : round2(base.amount - per * (n - 1)),
      date: addMonthsToDate(base.date, k - 1),
      invoice: card ? addMonths(invoiceMonthFor(card, base.date), k - 1) : null,
      inst: n > 1 ? { k, n, group } : null,
      split: k === 1 ? base.split : undefined,
    });
  }
}
/* ---------- dividir gasto com outras pessoas ---------- */
function splitLeftText(S, total) {
  const others = sum(S.list, s => parseMoney(String(s.amount ?? '')) || 0);
  return `Você fica com ${money(Math.max(total - others, 0))} · os outros te devem ${money(others)}`;
}
function splitEditorHTML(k, S, showPaid, hint) {
  const total = k === 'f' ? parseMoney(F.amount) : 0;
  return `<label class="row between card soft" style="padding:14px"><span><b>Dividir com outras pessoas?</b><div class="small muted">${hint || 'Anote quem te deve parte deste gasto. Aparece no quadro “Quem me deve”.'}</div></span><span class="switch"><input type="checkbox" id="${k}-split" ${S.on ? 'checked' : ''}><i></i></span></label>
  ${S.on ? `<div class="card soft stack split-box" style="padding:14px">
    ${S.list.map((s, i) => `<div class="split-row"><input class="input" data-sn="${i}" placeholder="Nome da pessoa" value="${esc(s.name || '')}"><input class="input num" data-sa="${i}" inputmode="decimal" placeholder="Quanto deve" value="${s.amount ? String(s.amount).replace('.', ',') : ''}">${showPaid ? `<label class="row small" style="gap:6px;white-space:nowrap"><input type="checkbox" data-sp="${i}" ${s.paid ? 'checked' : ''}> pagou</label>` : ''}<button type="button" class="icon-btn" data-sx="${i}" title="Tirar">${ic('x', 16)}</button></div>`).join('')}
    <div class="row wrap"><button type="button" class="btn sm line" id="${k}-sadd">+ Pessoa</button>${S.list.length ? `<button type="button" class="btn sm ghost" id="${k}-seq">Dividir igual</button>` : ''}</div>
    <div class="small muted" id="${k}-left">${k === 'f' ? splitLeftText(S, total) : ''}</div></div>` : ''}`;
}
function bindSplitEditor(m, k, S, getTotal, redraw) {
  const upd = () => { const r = m.querySelector(`#${k}-left`); if (r) r.textContent = splitLeftText(S, getTotal()); };
  m.querySelector(`#${k}-split`)?.addEventListener('change', e => { S.on = e.target.checked; if (S.on && !S.list.length) S.list.push({ id: uid(), name: '', amount: '' }); redraw(); });
  m.querySelector(`#${k}-sadd`)?.addEventListener('click', () => { S.list.push({ id: uid(), name: '', amount: '' }); redraw(); });
  m.querySelector(`#${k}-seq`)?.addEventListener('click', () => { const t = getTotal(), each = round2(t / (S.list.length + 1)); S.list.forEach(s => { s.amount = each; }); redraw(); });
  m.querySelectorAll('[data-sn]').forEach(el => el.addEventListener('input', () => { S.list[el.dataset.sn].name = el.value; }));
  m.querySelectorAll('[data-sa]').forEach(el => el.addEventListener('input', () => { S.list[el.dataset.sa].amount = el.value; upd(); }));
  m.querySelectorAll('[data-sp]').forEach(el => el.addEventListener('change', () => { const s = S.list[el.dataset.sp]; s.paid = el.checked; s.paidDate = el.checked ? todayISO() : undefined; }));
  m.querySelectorAll('[data-sx]').forEach(el => el.addEventListener('click', () => { S.list.splice(Number(el.dataset.sx), 1); if (!S.list.length) S.on = false; redraw(); }));
  upd();
}
function cleanSplit(S) {
  if (!S.on) return undefined;
  const out = S.list.map(s => ({ id: s.id || uid(), name: String(s.name || '').trim(), amount: round2(typeof s.amount === 'number' ? s.amount : parseMoney(String(s.amount || ''))), paid: !!s.paid, ...(s.paid ? { paidDate: s.paidDate || todayISO() } : {}) })).filter(s => s.name || s.amount > 0);
  out.forEach(s => { if (!s.name) s.name = 'Sem nome'; });
  return out.length ? out : undefined;
}
function setSplitPaid(tid, sid, paid) {
  const p = UI.profile, t = getItem(p, 'tx', tid); if (!t) return;
  put(p, 'tx', { ...t, split: (t.split || []).map(s => (s.id === sid ? { ...s, paid, paidDate: paid ? todayISO() : undefined } : s)) });
  toast(paid ? 'Marcado como recebido' : 'Voltou para a lista'); render();
}
function createTransfer(p, amount, date, payment, desc) {
  const link = uid();
  put(p, 'tx', { type: 'despesa', category: 'contrib', amount, date, payment, desc: desc || 'Repasse para Nossa Casa', link });
  put('casa', 'tx', { type: 'receita', category: 'repasse', amount, date, payment, from: p, desc: `Repasse de ${PROFILES[p].name}`, link });
  const ym = date.slice(0, 7), sp = splitFor(ym);
  if (contributed(p, ym).transfers >= sp.owe[p] && sp.owe[p] > 0) kvSet('casa', `settle:${p}:${ym}`, { date, amount: contributed(p, ym).transfers });
}
function deleteTx(mode) {
  const p = F.editP, t = getItem(p, 'tx', F.editId);
  if (!t) return closeModal();
  if (t.link) {
    del(p, 'tx', t.id);
    const other = p === 'casa' ? t.from : 'casa';
    if (isOpen(other)) all(other, 'tx').filter(x => x.link === t.link).forEach(x => del(other, 'tx', x.id));
    const person = p === 'casa' ? t.from : p; const ym = t.date.slice(0, 7);
    if (kvGet('casa', `settle:${person}:${ym}`, null) && contributed(person, ym).transfers < splitFor(ym).owe[person]) del('casa', 'kv', `settle:${person}:${ym}`);
  } else if (t.inst && mode === 'all') {
    all(p, 'tx').filter(x => x.inst?.group === t.inst.group).forEach(x => del(p, 'tx', x.id));
  } else del(p, 'tx', t.id);
  closeModal(); toast('Lançamento excluído'); render();
}

/* =================== voz =================== */
let REC = null;
function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Este navegador não reconhece voz. Use o microfone do teclado ou digite a frase.'); $('#voice-text')?.focus(); return; }
  if (REC) { stopVoice(); return; }
  REC = new SR(); REC.lang = 'pt-BR'; REC.interimResults = true; REC.continuous = false; REC.maxAlternatives = 1;
  REC.onresult = e => {
    const txt = [...e.results].map(r => r[0].transcript).join(' ');
    const inp = $('#voice-text'); if (inp) inp.value = txt;
    if (e.results[e.results.length - 1].isFinal) applyVoice(txt);
  };
  REC.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') toast(e.error === 'not-allowed' ? 'Permita o uso do microfone para lançar por voz.' : 'Não entendi, tente de novo.'); };
  REC.onend = () => { REC = null; if (F) F.listening = false; $('.mic')?.classList.remove('on'); };
  try { REC.start(); F.listening = true; $('.mic')?.classList.add('on'); } catch { REC = null; }
}
function stopVoice() { try { REC?.stop(); } catch { } REC = null; }
function applyVoice(text) {
  if (!text || !text.trim()) { toast('Fale ou digite a frase do gasto'); return; }
  const r = parseVoice(text, UI.profile);
  Object.assign(F, r, { fromVoice: true, listening: false });
  drawTxForm();
}

const NUMW = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function wordsToDigits(s) {
  const toks = s.split(/(\s+)/); const out = []; let i = 0;
  while (i < toks.length) {
    const w = toks[i];
    if (w in NUMW || (w === 'mil' && i === 0)) {
      let total = 0, cur = 0, j = i, last = i;
      while (j < toks.length) {
        const t = toks[j];
        if (/^\s+$/.test(t)) { j++; continue; }
        if (t in NUMW) { cur += NUMW[t]; last = j; j++; continue; }
        if (t === 'mil') { total += (cur || 1) * 1000; cur = 0; last = j; j++; continue; }
        if (t === 'e' && j + 2 < toks.length && (toks[j + 2] in NUMW)) { j++; continue; }
        break;
      }
      out.push(String(total + cur)); i = last + 1;
    } else { out.push(w); i++; }
  }
  return out.join('');
}
function parseVoice(text, profile) {
  let s = wordsToDigits(norm(text)).replace(/r\$\s*/g, 'r$ ');
  const r = {};
  // tipo
  if (/\b(recebi|ganhei|entrou|caiu|salario|freela|comissao|pagamento do cliente)\b/.test(s)) r.type = 'receita';
  else if (profile !== 'casa' && /\b(transferi|repassei|repasse)\b/.test(s)) r.type = 'transferencia';
  else r.type = 'despesa';
  // parcelas
  const inst = s.match(/(?:parcelad[oa]\s+)?(?:em\s+)?(\d{1,2})\s*(?:x|vezes|parcelas)\b/) || s.match(/parcelad[oa]\s+em\s+(\d{1,2})/);
  if (inst && r.type === 'despesa') { const n = Number(inst[1]); if (n >= 2) { r.parcelado = true; r.n = n; } s = s.replace(inst[0], ' '); } else { r.parcelado = false; }
  // data
  const d = new Date();
  if (/\banteontem\b/.test(s)) d.setDate(d.getDate() - 2); else if (/\bontem\b/.test(s)) d.setDate(d.getDate() - 1);
  const dm = s.match(/\bdia\s+(\d{1,2})\b/);
  if (dm) { d.setDate(Math.min(Number(dm[1]), 31)); s = s.replace(dm[0], ' '); }
  r.date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // valor
  const am = s.match(/r\$ ?(\d[\d.]*(?:,\d{1,2})?)/) || s.match(/(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais|real|conto|contos|pila)\b/) || s.match(/(\d[\d.]*(?:,\d{1,2})?)/);
  if (am) {
    let v = parseMoney(am[1]);
    const cents = s.match(/(?:e\s+)?(\d{1,2})\s*centavos/); if (cents && !am[1].includes(',')) v += Number(cents[1]) / 100;
    r.amount = String(round2(v).toFixed(2)).replace('.', ',');
  }
  // loja
  const st = allStores().find(x => (x.words || []).some(w => s.includes(norm(w))) && x.id !== 'supermercado') || (/\bsupermercado|mercado\b/.test(s) && !/mercado livre/.test(s) ? findStore('supermercado') : null);
  r.store = st ? st.id : '';
  // pagamento
  if (/cartao (do |da )?(casa|conjunto|nosso)|cartao conjunto|conjunto/.test(s)) r.payment = 'card_casa';
  else if (/cartao (da )?th?ais/.test(s)) r.payment = 'card_thais';
  else if (/cartao (do )?romulo/.test(s)) r.payment = 'card_romulo';
  else if (/\bpix\b/.test(s)) r.payment = 'pix';
  else if (/\bdebito\b/.test(s)) r.payment = 'debito';
  else if (/\b(dinheiro|especie)\b/.test(s)) r.payment = 'dinheiro';
  else if (/\b(cartao|credito)\b/.test(s)) r.payment = defaultPayment(profile);
  // perfil
  r.profile = profile;
  if (profile !== 'casa' && (r.payment === 'card_casa' || /\b(nossa casa|categoria casa|pra casa|para casa|da casa|lar|conjunt[oa])\b/.test(s))) r.profile = 'casa';
  // categoria
  const K = r.profile === 'casa' ? [
    ['alimentacao', /(supermercado|mercado(?! livre)|feira|acougue|padaria|ifood|delivery|comida|restaurante|pizza|lanche)/],
    ['contas', /\b(luz|energia|agua|gas|internet)\b/], ['streaming', /(netflix|spotify|prime|streaming|\btv\b|disney|max)/],
    ['moradia', /(aluguel|financiamento|condominio|iptu|parcela da casa)/], ['pets', /(pet|racao|veterinario|cachorro|gato)/],
    ['lazer2', /(cinema|passeio|viagem|jantar|\bbar\b|show|lazer)/], ['manutencao', /(reforma|manutencao|movel|moveis|limpeza|diarista|faxina|utensilio|decoracao|casa)/],
  ] : [
    ['transporte', /(gasolina|posto|combustivel|uber|\b99\b|onibus|estacionamento|transporte|etanol)/], ['alimentacao_p', /(ifood|lanche|almoco|jantar|restaurante|comida|cafe|mercado(?! livre))/],
    ['roupas', /(roupa|sapato|salao|cabelo|unha|maquiagem|farmacia|academia|shein|perfume|skincare)/], ['cursos', /(curso|livro|faculdade|trabalho|material)/],
    ['assinaturas', /(netflix|spotify|assinatura|prime|icloud)/], ['presentes', /presente/], ['hobbies', /(jogo|game|hobby|hobbie)/], ['lazer', /(cinema|\bbar\b|show|festa|lazer|viagem|passeio)/],
  ];
  if (r.type === 'receita') r.category = /salario/.test(s) ? 'salario' : /freela/.test(s) ? 'freela' : /comissao/.test(s) ? 'comissao' : 'extra';
  else if (r.type === 'despesa') { const hit = K.find(([, re]) => re.test(s)); r.category = hit ? hit[0] : (r.profile === 'casa' ? 'manutencao' : 'outros'); if (r.category === 'alimentacao') { const sub = s.match(/(feira|acougue|padaria|ifood|delivery)/); r.sub = sub ? { feira: 'Feira', acougue: 'Açougue', padaria: 'Padaria', ifood: 'Delivery', delivery: 'Delivery' }[sub[1]] : 'Supermercado'; } }
  if (!r.payment) r.payment = r.type === 'despesa' ? defaultPayment(r.profile) : '';
  if (r.type === 'transferencia') r.payment = r.payment && !cardById(r.payment) ? r.payment : 'pix';
  r.desc = st ? '' : text.trim().replace(/^./, c => c.toUpperCase()).slice(0, 60);
  return r;
}

/* =================== gastos fixos =================== */
function openFixed(id, group, name) {
  const p = UI.profile, GR = fixedGroups(p), g0 = group || Object.keys(GR)[0];
  const f = id ? getItem(p, 'fixed', id) : { group: g0, name: name || '', amount: 0, dueDay: 10, category: GR[g0].cat, store: findStore(name)?.id || (group === 'financiamento' ? 'caixa' : '') };
  const split = (f.split || []).map(s => ({ ...s }));
  const fin = f.group === 'financiamento';
  const curN = f.financing ? monthsBetween(f.financing.first, UI.month) + 1 : 1;
  const m = openModal(`${modalHead(id ? 'Editar conta fixa' : 'Nova conta fixa')}<div class="modal-body stack">
    <div class="fields">
      <label class="field full"><span>Nome</span><input class="input" id="x-name" value="${esc(f.name)}" placeholder="Ex.: Energia elétrica"></label>
      <label class="field"><span>Grupo</span><select class="input" id="x-group">${Object.entries(GR).map(([k, g]) => `<option value="${k}" ${f.group === k ? 'selected' : ''}>${g.name}</option>`).join('')}</select></label>
      <label class="field"><span>Categoria</span><select class="input" id="x-cat">${[...expCats(p).filter(c => !c.hidden), findCat('outros')].map(c => `<option value="${c.id}" ${f.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Valor mensal (estimado)</span>${moneyField('x-amount', f.amount)}</label>
      <label class="field"><span>Dia do vencimento</span><input class="input" type="number" min="1" max="31" id="x-due" value="${f.dueDay}"></label>
      <label class="field full"><span>Logo (opcional)</span><select class="input" id="x-store"><option value="">Nenhuma</option>${STORES.map(s => `<option value="${s.id}" ${f.store === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
    </div>
    <div id="x-fin" class="${fin ? '' : 'hidden'} fields card soft">
      <label class="field"><span>Parcela de ${monthLabel(UI.month)}</span><input class="input" type="number" min="1" id="x-n" value="${curN}"></label>
      <label class="field"><span>Total de parcelas</span><input class="input" type="number" min="1" id="x-total" value="${f.financing?.total || 360}"></label>
    </div>
    <div id="x-splitwrap"></div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="x-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="x-save">Salvar</button></div>`);
  m.querySelector('#x-group').addEventListener('change', e => { m.querySelector('#x-fin').classList.toggle('hidden', e.target.value !== 'financiamento'); m.querySelector('#x-cat').value = GR[e.target.value].cat; });
  m.querySelector('#x-del')?.addEventListener('click', () => confirmModal(`Excluir “${esc(f.name)}”? Os pagamentos já lançados continuam no extrato.`, 'Excluir', () => del(p, 'fixed', id)));
  const SE = { on: split.length > 0, list: split };
  const drawSplit = () => { const w = m.querySelector('#x-splitwrap'); w.innerHTML = splitEditorHTML('x', SE, false, 'Todo mês, quem divide esta conta com você?'); bindSplitEditor(w, 'x', SE, () => parseMoney(val(m, '#x-amount')), drawSplit); };
  drawSplit(); m.querySelector('#x-amount').addEventListener('input', () => { const r = m.querySelector('#x-left'); if (r) r.textContent = splitLeftText(SE, parseMoney(val(m, '#x-amount'))); });
  m.querySelector('#x-save').addEventListener('click', () => {
    const g = val(m, '#x-group');
    const item = { ...f, split: cleanSplit(SE), name: val(m, '#x-name').trim() || 'Conta', group: g, category: val(m, '#x-cat'), amount: parseMoney(val(m, '#x-amount')), dueDay: Math.min(31, Math.max(1, Number(val(m, '#x-due')) || 10)), store: val(m, '#x-store') };
    if (g === 'financiamento') { const n = Math.max(1, Number(val(m, '#x-n')) || 1); item.financing = { total: Math.max(n, Number(val(m, '#x-total')) || 360), first: addMonths(UI.month, -(n - 1)) }; } else delete item.financing;
    if (!id) item.start = UI.month;
    if (!item.split) delete item.split;
    put(p, 'fixed', item); closeModal(); toast('Conta salva'); render();
  });
}
function openFixedPay(id) {
  const p = UI.profile, f = getItem(p, 'fixed', id), ym = UI.month, n = fixedNumber(f, ym);
  const due = `${ym}-${pad(Math.min(f.dueDay, daysIn(ym)))}`;
  const m = openModal(`${modalHead(`Pagar ${esc(f.name)}`)}<div class="modal-body stack">
    ${n ? `<div class="confirm-banner">Parcela ${n}/${f.financing.total} do financiamento</div>` : ''}${f.split?.length ? `<div class="confirm-banner">Dividido com ${esc(f.split.map(s => `${s.name} (${money(s.amount)})`).join(', '))}. Vai para o quadro “Quem me deve”.</div>` : ''}
    ${moneyField('y-amount', f.amount, { big: true })}
    <div class="fields"><label class="field"><span>Forma de pagamento</span><select class="input" id="y-pay">${paymentOptions(p).map(o => `<option value="${o.id}" ${o.id === 'pix' ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Data do pagamento</span><input class="input" type="date" id="y-date" value="${todayISO() < due && ym === curMonth() ? todayISO() : (ym === curMonth() ? todayISO() : due)}"></label></div>
    <label class="row small muted"><input type="checkbox" id="y-upd" checked> Usar este valor como estimativa dos próximos meses</label></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="y-ok">Marcar como pago</button></div>`, { sm: true });
  m.querySelector('#y-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#y-amount')); if (!(amount > 0)) return toast('Informe o valor');
    const payment = val(m, '#y-pay'), date = val(m, '#y-date'), card = cardById(payment);
    const split = f.split?.length ? f.split.map(s => ({ id: uid(), name: s.name, amount: f.amount ? round2(s.amount * amount / f.amount) : s.amount, paid: false })) : undefined;
    put(p, 'tx', { type: 'despesa', amount, date, payment, category: f.category, desc: f.name, store: f.store, fixedId: f.id, fixedMonth: ym, invoice: card ? invoiceMonthFor(card, date) : null, inst: n ? { k: n, n: f.financing.total } : null, split });
    if (m.querySelector('#y-upd').checked && amount !== f.amount) put(p, 'fixed', { ...f, amount, split: f.split?.length ? f.split.map(s => ({ ...s, amount: f.amount ? round2(s.amount * amount / f.amount) : s.amount })) : f.split });
    closeModal(); toast(`${f.name}: pago`); render();
  });
}

/* =================== cartões =================== */
function openCard(id) {
  const c = id ? cardById(id) : { name: '', owner: UI.profile, bank: '', last4: '', closingDay: 25, dueDay: 5, limit: 0 };
  const m = openModal(`${modalHead(id ? 'Editar cartão' : 'Novo cartão')}<div class="modal-body"><div class="fields">
    <label class="field full"><span>Nome</span><input class="input" id="c-name" value="${esc(c.name)}" placeholder="Ex.: Cartão da Thaís"></label>
    <div class="field"><span class="small muted" style="font-weight:600">De quem é</span><div class="input" style="background:#fff">${c.owner === 'casa' || (!c.owner && UI.profile === 'casa') ? 'Conjunto (Nossa Casa)' : PROFILES[c.owner || UI.profile].name}</div></div>
    <label class="field"><span>Banco</span><input class="input" id="c-bank" value="${esc(c.bank)}" placeholder="Ex.: Nubank"></label>
    <label class="field"><span>Últimos 4 dígitos</span><input class="input" id="c-last4" maxlength="4" inputmode="numeric" value="${esc(c.last4)}"></label>
    <label class="field"><span>Limite</span>${moneyField('c-limit', c.limit, { placeholder: 'Opcional' })}</label>
    <label class="field"><span>Dia do fechamento</span><input class="input" type="number" min="1" max="31" id="c-close" value="${c.closingDay}"></label>
    <label class="field"><span>Dia do vencimento</span><input class="input" type="number" min="1" max="31" id="c-due" value="${c.dueDay}"></label>
  </div><p class="small muted">Compras feitas no dia do fechamento ou depois entram na fatura seguinte.</p></div>
  <div class="modal-foot">${id && !id.startsWith('card_') ? '<button class="btn danger" id="c-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="c-save">Salvar</button></div>`);
  m.querySelector('#c-del')?.addEventListener('click', () => confirmModal('Excluir este cartão? As compras feitas nele continuam no extrato.', 'Excluir', () => del('casa', 'cards', id)));
  m.querySelector('#c-save').addEventListener('click', () => {
    put('casa', 'cards', { ...c, name: val(m, '#c-name').trim() || 'Cartão', owner: c.owner || UI.profile, bank: val(m, '#c-bank').trim(), last4: val(m, '#c-last4').replace(/\D/g, '').slice(0, 4), limit: parseMoney(val(m, '#c-limit')), closingDay: Math.min(31, Math.max(1, Number(val(m, '#c-close')) || 1)), dueDay: Math.min(31, Math.max(1, Number(val(m, '#c-due')) || 10)) });
    closeModal(); toast('Cartão salvo'); render();
  });
}

/* =================== caixinhas =================== */
const BOX_ICONS = ['piggy-bank', 'life-buoy', 'plane', 'sofa', 'landmark', 'graduation-cap', 'gift', 'car', 'gem', 'baby', 'tree-palm', 'coins'];
function openBox(id, name) {
  const p = UI.profile, b = id ? getItem(p, 'boxes', id) : { name: name || '', goal: 0, icon: name?.includes('Viagem') ? 'plane' : name?.includes('Reforma') ? 'sofa' : name?.includes('Amortiza') ? 'landmark' : name?.includes('Emerg') ? 'life-buoy' : 'piggy-bank' };
  let icon = EMOJI_IC[b.icon] || b.icon;
  const m = openModal(`${modalHead(id ? 'Editar caixinha' : 'Nova caixinha')}<div class="modal-body stack">
    <label class="field"><span>Nome</span><input class="input" id="b-name" value="${esc(b.name)}" placeholder="Ex.: Viagem"></label>
    <label class="field"><span>Meta</span>${moneyField('b-goal', b.goal, { placeholder: 'Opcional' })}</label>
    <div class="chips" id="b-icons">${BOX_ICONS.map(i => `<button class="chip ${i === icon ? 'active' : ''}" data-i="${i}" type="button">${ic(i, 18)}</button>`).join('')}</div></div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="b-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="b-save">Salvar</button></div>`, { sm: true });
  m.querySelector('#b-icons').addEventListener('click', e => { const c = e.target.closest('[data-i]'); if (!c) return; icon = c.dataset.i; $$('#b-icons .chip').forEach(x => x.classList.toggle('active', x === c)); });
  m.querySelector('#b-del')?.addEventListener('click', () => {
    const bal = boxBalance(p, id);
    confirmModal(bal > 0 ? `Esta caixinha tem ${money(bal)}. Ao excluir, o valor volta para o saldo em conta.` : 'Excluir esta caixinha?', 'Excluir', () => {
      if (bal > 0) put(p, 'moves', { boxId: id, kind: 'resgatar', amount: bal, date: todayISO() });
      del(p, 'boxes', id);
    });
  });
  m.querySelector('#b-save').addEventListener('click', () => { put(p, 'boxes', { ...b, name: val(m, '#b-name').trim() || 'Caixinha', goal: parseMoney(val(m, '#b-goal')), icon }); closeModal(); render(); });
}
function openBoxMove(id, kind) {
  const p = UI.profile, b = getItem(p, 'boxes', id);
  const label = { guardar: 'Guardar dinheiro', resgatar: 'Resgatar', rendimento: 'Registrar rendimento' }[kind];
  const m = openModal(`${modalHead(`${label} · ${esc(b.name)}`)}<div class="modal-body stack">
    ${moneyField('m-amount', '', { big: true })}
    <label class="field"><span>Data</span><input class="input" type="date" id="m-date" value="${todayISO()}"></label>
    <p class="small muted">${kind === 'guardar' ? `Sai do saldo em conta (${money(profileBalance(p))}).` : kind === 'resgatar' ? `Disponível na caixinha: ${money(boxBalance(p, id))}.` : 'Rendimento soma na caixinha sem mexer no saldo em conta.'}</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="m-ok">${label}</button></div>`, { sm: true });
  setTimeout(() => m.querySelector('#m-amount').focus(), 50);
  m.querySelector('#m-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#m-amount')); if (!(amount > 0)) return toast('Informe o valor');
    if (kind === 'resgatar' && amount > boxBalance(p, id) + 0.001) return toast('Valor maior que o saldo da caixinha');
    put(p, 'moves', { boxId: id, kind, amount, date: val(m, '#m-date') }); closeModal(); toast('Pronto!'); render();
  });
}

/* =================== ajustes =================== */
function openBudgets() {
  const p = UI.profile, cats = expCats(p).filter(c => !c.hidden);
  const m = openModal(`${modalHead('Orçamento mensal por categoria')}<div class="modal-body"><div class="stack">${cats.map(c => `<label class="row">${catIc(c)}<span class="grow">${c.name}</span><span style="max-width:170px">${moneyField('', kvGet(p, 'budget:' + c.id, 0), { attrs: `data-b="${c.id}"` })}</span></label>`).join('')}</div></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="bd-save">Salvar</button></div>`);
  m.querySelector('#bd-save').addEventListener('click', () => { $$('[data-b]', m).forEach(i => kvSet(p, 'budget:' + i.dataset.b, parseMoney(i.value))); closeModal(); toast('Orçamento salvo'); render(); });
}
function openHouseTotal() {
  const cur = kvGet('casa', 'houseBudget', null);
  const autoV = (() => { const v = kvGet('casa', 'houseBudget', null); const d = all('casa', 'kv').find(x => x.id === 'houseBudget'); if (d) d.v = null; const a = houseTotal(UI.month); if (d) d.v = v; return a; })();
  const m = openModal(`${modalHead('Total da casa para a divisão')}<div class="modal-body stack">
    <p class="small muted">Automático: soma das contas fixas + orçamento das categorias variáveis da casa (alimentação, manutenção, lazer a dois, pets, reserva, outros) = <b>${money(autoV)}</b>.</p>
    <label class="field"><span>Valor fixo por mês (deixe vazio para usar o automático)</span>${moneyField('h-v', cur || '', { placeholder: money(autoV).replace('R$', '').trim() })}</label></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="h-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#h-ok').addEventListener('click', () => { const v = val(m, '#h-v').trim(); kvSet('casa', 'houseBudget', v ? parseMoney(v) : null); closeModal(); render(); });
}
function settleNow() {
  const p = UI.profile, ym = UI.month, sp = splitFor(ym);
  const left = round2(sp.owe[p] - contributed(p, ym).transfers);
  const m = openModal(`${modalHead('Confirmar transferência')}<div class="modal-body stack">
    <p>Transferir <b>${money(left)}</b> de ${PROFILES[p].name} para <b>Nossa Casa</b> referente a ${monthLabel(ym)}?</p>
    <label class="field"><span>Forma</span><select class="input" id="s-pay"><option value="pix">Pix</option><option value="debito">Débito</option><option value="dinheiro">Dinheiro</option></select></label>
    <p class="small muted">Registra a saída aqui (Contribuição Casa), a entrada na Casa e marca o acerto como concluído.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="s-ok">Confirmar</button></div>`, { sm: true });
  m.querySelector('#s-ok').addEventListener('click', () => {
    const date = ym === curMonth() ? todayISO() : `${ym}-${pad(Math.min(daysIn(ym), Number(todayISO().slice(8))))}`;
    createTransfer(p, left, date, val(m, '#s-pay'), `Repasse ${monthLabel(ym)}`);
    kvSet('casa', `settle:${p}:${ym}`, { date, amount: sp.owe[p] });
    closeModal(); toast('Acerto concluído'); render();
  });
}
function pinInputs(title, onOk, { two = true, extra = '' } = {}) {
  const m = openModal(`${modalHead(title)}<div class="modal-body stack">${extra}
    <label class="field"><span>Novo PIN (4 dígitos)</span><input class="input" type="password" inputmode="numeric" maxlength="4" id="pp1" autocomplete="off"></label>
    ${two ? '<label class="field"><span>Repita o PIN</span><input class="input" type="password" inputmode="numeric" maxlength="4" id="pp2" autocomplete="off"></label>' : ''}</div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="pp-ok">Salvar</button></div>`, { sm: true });
  m.querySelector('#pp-ok').addEventListener('click', async () => {
    const a = val(m, '#pp1'), b = two ? val(m, '#pp2') : a;
    if (!/^\d{4}$/.test(a)) return toast('O PIN deve ter 4 números');
    if (a !== b) return toast('Os PINs não conferem');
    m.querySelector('#pp-ok').disabled = true;
    await onOk(a); closeModal(); render();
  });
}
function askPin(p, title) {
  return new Promise(resolve => {
    const m = openModal(`${modalHead(title || `PIN de ${PROFILES[p].name}`)}<div class="modal-body stack"><p class="small muted">Para incluir os dados pessoais de ${PROFILES[p].name}, digite o PIN dela${p === 'romulo' ? '' : ''}.</p>
      <input class="input" type="password" inputmode="numeric" maxlength="4" id="ap" autocomplete="off" style="font-size:1.4rem;text-align:center;letter-spacing:.5em"></div>
      <div class="modal-foot"><button class="btn line" id="ap-c">Cancelar</button><button class="btn" id="ap-ok">Confirmar</button></div>`, { sm: true });
    m.querySelector('.modal-body p').textContent = `Para incluir os dados pessoais de ${PROFILES[p].name}, é preciso o PIN deste perfil.`;
    const inp = m.querySelector('#ap'); setTimeout(() => inp.focus(), 50);
    const done = async () => { const r = await tryDecrypt(p, inp.value); if (!r) { toast('PIN incorreto'); inp.value = ''; return; } closeModal(); resolve(r.doc); };
    m.querySelector('#ap-ok').addEventListener('click', done);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(); });
    m.querySelector('#ap-c').addEventListener('click', () => { closeModal(); resolve(null); });
    m.querySelector('[data-act=close]').addEventListener('click', () => resolve(null));
  });
}

/* =================== ações =================== */
const ACTIONS = {
  close: () => closeModal(),
  nav: d => { UI.view = d.v; UI.fab = false; render(); window.scrollTo(0, 0); },
  switch: d => switchProfile(d.p),
  month: d => { UI.month = addMonths(UI.month, Number(d.d)); render(); },
  fab: () => { UI.fab = !UI.fab; render(); },
  'new-tx': d => { UI.fab = false; render(); openTxForm({ type: d.type }); },
  'new-voice': () => { UI.fab = false; render(); openTxForm({ voice: true }); },
  'edit-tx': d => { const p = d.p || UI.profile; const t = getItem(p, 'tx', d.id); if (!t) return; if (t.source === 'freela' && typeof openFreela === 'function') openFreela(p, t.id); else openTxForm({ edit: t, p }); },
  pin: d => pinKey(d.k),
  'pin-forgot': () => {
    const p = UI.profile;
    const m = openModal(`${modalHead('Esqueci meu PIN')}<div class="modal-body stack"><p>Por segurança, os dados de ${PROFILES[p].name} são criptografados com o PIN e <b>não podem ser recuperados</b> sem ele.</p><p class="small muted">Se quiser recomeçar, apague o perfil pessoal e crie um PIN novo. Os dados da Nossa Casa não são afetados. Digite APAGAR para confirmar.</p><input class="input" id="fg"></div>
      <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn danger" id="fg-ok">Apagar e recomeçar</button></div>`, { sm: true });
    m.querySelector('#fg-ok').addEventListener('click', () => { if (val(m, '#fg').trim().toUpperCase() !== 'APAGAR') return toast('Digite APAGAR'); resetPersonal(p); closeModal(); UI.pin = ''; UI.pinStage = null; render(); });
  },
  'lock-now': async () => { const p = UI.profile; await lock(p); render(); },
  ftype: d => { UI.ftype = d.k; render(); },
  'f-type': d => { F.type = d.k; F.category = null; if (d.k === 'transferencia') F.payment = 'pix'; else if (d.k === 'despesa' && !F.payment) F.payment = defaultPayment(F.profile); drawTxForm(); },
  'f-prof': d => { F.profile = d.p; F.category = null; if (F.type === 'despesa' && !paymentOptions(d.p).some(o => o.id === F.payment)) F.payment = defaultPayment(d.p); drawTxForm(); },
  'f-cat': d => { F.category = d.c; drawTxForm(); },
  'f-catmode': () => { F.catEdit = !F.catEdit; drawTxForm(); },
  'f-catedit': d => { const p = F.profile; const c = getItem(p, 'cats', d.c) || builtinCats(p).find(x => x.id === d.c); if (c) openCategory(p, c, () => { if (F.category === d.c && !expCats(p).some(x => x.id === d.c)) F.category = null; drawTxForm(); }); },
  'f-sub': d => { F.sub = d.s; drawTxForm(); },
  'f-store': d => {
    F.store = F.store === d.s ? '' : d.s;
    const st = findStore(F.store);
    if (st && !F.category) { const map = { ifood: F.profile === 'casa' ? 'alimentacao' : 'alimentacao_p', supermercado: F.profile === 'casa' ? 'alimentacao' : 'alimentacao_p', spotify: F.profile === 'casa' ? 'streaming' : 'assinaturas', shein: F.profile === 'casa' ? null : 'roupas' }; if (map[st.id] && F.type === 'despesa') F.category = map[st.id]; if (st.id === 'ifood') F.sub = 'Delivery'; }
    drawTxForm();
  },
  'f-save': () => saveTx(),
  'f-delete': () => {
    const t = getItem(F.editP, 'tx', F.editId);
    if (t?.inst?.group) {
      const m = $('#modal-root .modal-foot');
      m.innerHTML = `<span class="small muted" style="margin-right:auto">Excluir parcelas:</span><button class="btn line" data-act="close">Cancelar</button><button class="btn danger" data-act="f-del-one">Só esta</button><button class="btn danger" data-act="f-del-all">Todas as ${t.inst.n}</button>`;
    } else if (t?.link) {
      const m = $('#modal-root .modal-foot');
      m.innerHTML = `<span class="small muted" style="margin-right:auto">Exclui a transferência nos dois perfis.</span><button class="btn line" data-act="close">Cancelar</button><button class="btn danger" data-act="f-del-one">Excluir</button>`;
    } else deleteTx('one');
  },
  'f-del-one': () => deleteTx('one'),
  'f-del-all': () => deleteTx('all'),
  voice: () => startVoice(),
  'voice-apply': () => applyVoice($('#voice-text')?.value),
  'fixed-new': d => openFixed(null, d.g, d.name),
  'fixed-edit': d => openFixed(d.id),
  'fixed-pay': d => openFixedPay(d.id),
  'fixed-unpay': d => { const p = UI.profile, st = fixedStatus(getItem(p, 'fixed', d.id), UI.month, p); if (st.tx) confirmModal('Desfazer este pagamento? O lançamento será excluído.', 'Desfazer', () => del(p, 'tx', st.tx.id), false); },
  'split-paid': d => setSplitPaid(d.t, d.s, true),
  'split-undo': d => setSplitPaid(d.t, d.s, false),
  'card-edit': d => openCard(d.id),
  'box-edit': d => openBox(d.id, d.name),
  'box-move': d => openBoxMove(d.id, d.k),
  budgets: () => openBudgets(),
  'house-total': () => openHouseTotal(),
  settle: () => settleNow(),
  'pin-change': () => pinInputs('Trocar meu PIN', async pin => { await changePin(UI.profile, pin); toast('PIN alterado'); }),
  'casa-pin': () => pinInputs('PIN da Nossa Casa', async pin => { kvSet('casa', 'casaPin', await sha('casa:' + pin)); UI.casaOk = true; toast('PIN da casa criado'); }, { extra: kvGet('casa', 'casaPin', null) ? '<button class="btn sm danger" id="cp-rm" type="button">Remover PIN da casa</button>' : '<p class="small muted">Opcional. Vocês dois usam o mesmo PIN para abrir a Nossa Casa.</p>' }),
  'copy-invite': () => { navigator.clipboard?.writeText(inviteLink()).then(() => toast('Link copiado. Envie para o outro celular.')).catch(() => toast('Copie o link manualmente')); },
  'sync-now': () => { Sync.run().then(() => { toast(Sync.status === 'ok' ? 'Sincronizado' : 'Falha ao sincronizar'); render(); }); },
  'welcome-create': () => { LS.set('welcomed', true); ACTIONS['sync-create'](); render(); },
  'welcome-join': () => { LS.set('welcomed', true); render(); ACTIONS['sync-join'](); },
  'welcome-skip': () => { LS.set('welcomed', true); render(); },
  'sync-create': () => { LS.set('household', randB64(15).replace(/[+/=]/g, '').slice(0, 18)); DB.pending.add('casa'); Sync.run().then(render); toast('Casa criada online'); },
  'sync-join': () => {
    const m = openModal(`${modalHead('Entrar na nossa casa')}<div class="modal-body stack"><label class="field"><span>Código ou link de convite</span><input class="input" id="j-code"></label></div><div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="j-ok">Entrar</button></div>`, { sm: true });
    m.querySelector('#j-ok').addEventListener('click', () => { const v = val(m, '#j-code').trim(); const code = (v.match(/casa=([\w-]+)/) || [, v])[1]; if (!code) return; LS.set('household', code); closeModal(); Sync.run().then(render); toast('Conectando…'); });
  },
  'sync-leave': () => confirmModal('Desconectar este aparelho da sincronização? Os dados continuam aqui e online.', 'Desconectar', () => { LS.del('household'); }),
  'cfg-save': () => { LS.set('sb_url', $('[data-cfg=sb_url]').value.trim()); LS.set('sb_key', $('[data-cfg=sb_key]').value.trim()); toast('Configuração salva'); Sync.schedule(100); render(); },
  backup: () => {
    const blob = new Blob([JSON.stringify({ app: 'nossas-financas', v: 1, at: new Date().toISOString(), casa: DB.casa, env: DB.env }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `backup-financas-${todayISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  report: () => generateReport(),
};
document.addEventListener('click', async e => {
  if (e.target.id === 'cp-rm') { del('casa', 'kv', 'casaPin'); closeModal(); toast('PIN da casa removido'); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) { if (UI.fab && !e.target.closest('.fab-menu')) { UI.fab = false; render(); } return; }
  if (el.tagName === 'INPUT') return;
  const fn = ACTIONS[el.dataset.act]; if (!fn) return;
  e.preventDefault(); await fn(el.dataset, el);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.act === 'toggle-prop') { const t = getItem(UI.profile, 'tx', el.dataset.id); if (t) { put(UI.profile, 'tx', { ...t, proportional: el.checked }); render(); } }
  if (el.dataset.act === 'restore' && el.files[0]) {
    try {
      const data = JSON.parse(await el.files[0].text());
      if (data.app !== 'nossas-financas') throw new Error();
      DB.casa = mergeDocs(DB.casa, data.casa); DB.pending.add('casa');
      for (const p of PEOPLE) if (data.env?.[p] && (!DB.env[p] || (data.env[p].updatedAt || 0) > (DB.env[p].updatedAt || 0)) && !DB.priv[p]) { DB.env[p] = data.env[p]; LS.set('env:' + p, data.env[p]); DB.pending.add(p); }
      saveNow(); toast('Backup restaurado'); render();
    } catch { toast('Arquivo de backup inválido'); }
  }
});
document.addEventListener('input', e => {
  if (e.target.dataset.input === 'q') {
    UI.q = e.target.value; const pos = e.target.selectionStart; render();
    const i = $('[data-input=q]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal-root .overlay')) closeModal(); });
