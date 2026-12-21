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
           <button class="btn sm ghost" style="margin-top:10px" data-act="src-add" data-src="${src.id}">+ Lançar ${src.id === 'freela' ? 'freela' : 'valor'}</button>`;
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

/* =================== casamento =================== */
function weddingStatus(w) {
  const left = round2((w.total || 0) - (w.paid || 0));
  if (w.total > 0 && left <= 0) return { k: 'pago', label: 'Pago', cls: 'ok', left: 0 };
  const late = w.deadline && w.deadline < todayISO();
  if (w.paid > 0) return { k: 'entrada', label: late ? 'Entrada paga · vencido' : 'Entrada paga', cls: late ? 'late' : 'pend', left };
  return { k: 'falta', label: late ? 'Falta pagar · vencido' : 'Falta pagar', cls: late ? 'late' : 'pend', left };
}
VIEWS.casamento = () => {
  const items = all('casa', 'wedding').sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const total = sum(items, w => w.total), paid = sum(items, w => Math.min(w.paid || 0, w.total || 0)), left = round2(total - paid);
  const next = items.find(w => weddingStatus(w).k !== 'pago' && w.deadline);
  return `<div class="grid g3">
    <div class="card hero"><div class="label">${ic('rings')} Total do casamento</div><div class="big num">${money(total)}</div><div class="small" style="opacity:.92;margin-top:10px">${items.length} item(ns) · fora do saldo e das despesas do mês</div></div>
    <div class="card stat"><div class="label"><span class="dot-ic">${ic('check')}</span>Já pago</div><div class="val num pos">${money(paid)}</div><div class="sub">${total ? pct(paid / total * 100) + ' do total' : '—'}</div></div>
    <div class="card stat"><div class="label"><span class="dot-ic">${ic('hourglass')}</span>Falta pagar</div><div class="val num" style="color:#a87412">${money(left)}</div><div class="sub">${next ? `Próximo: ${esc(next.what)} até ${dateBR(next.deadline)}` : 'Nada pendente'}</div></div>
  </div>
  <div class="card section"><div class="card-title"><h3>Itens do casamento</h3><div class="row wrap"><button class="btn sm line" data-act="wed-import">${ic('upload')} Importar planilha</button><button class="btn sm" data-act="wed-edit">+ Adicionar item</button></div></div>
    ${items.length ? `<div class="wed-row head"><span>O que é</span><span>Fornecedor</span><span>Valor total</span><span>Entrada/pago</span><span>Falta pagar</span><span>Data limite</span><span>Status</span></div>
    ${items.map(w => { const st = weddingStatus(w); return `<div class="wed-row" data-act="wed-edit" data-id="${w.id}">
      <b class="ellipsis">${esc(w.what)}</b><span class="w-sup ellipsis">${esc(w.supplier || '—')}</span><span class="w-tot num">${money(w.total)}</span><span class="w-paid num">${money(w.paid)}</span>
      <b class="num" style="color:${st.left > 0 ? '#a87412' : 'var(--ok)'}">${money(st.left)}</b><span class="w-date">${w.deadline ? dateBR(w.deadline) : '—'}</span>
      <span class="row" style="gap:6px;justify-content:flex-end"><span class="pill ${st.cls}">${st.label}</span>${st.k !== 'pago' ? `<button class="btn sm" data-act="wed-pay" data-id="${w.id}">Pagar</button>` : ''}</span></div>`; }).join('')}`
    : `<div class="empty"><div class="e-ic">${ic('rings')}</div>Adicione os itens do casamento um a um ou importe a planilha de vocês.<br><span class="small">Os valores daqui não entram no saldo nem nas despesas do mês da tela inicial.</span></div>`}
  </div>`;
};
function openWedding(id) {
  const w = id ? getItem('casa', 'wedding', id) : { what: '', supplier: '', total: 0, paid: 0, deadline: '', notes: '', payments: [] };
  const m = openModal(`${modalHead(id ? 'Item do casamento' : 'Novo item do casamento')}<div class="modal-body stack"><div class="fields">
    <label class="field full"><span>O que é</span><input class="input" id="w-what" value="${esc(w.what)}" placeholder="Ex.: Buffet, fotógrafo, vestido"></label>
    <label class="field full"><span>Fornecedor</span><input class="input" id="w-sup" value="${esc(w.supplier || '')}"></label>
    <label class="field"><span>Valor total</span>${moneyField('w-total', w.total)}</label>
    <label class="field"><span>Entrada / já pago</span>${moneyField('w-paid', w.paid)}</label>
    <label class="field"><span>Falta pagar</span><div class="input num" id="w-left" style="background:#fff">${money(Math.max((w.total || 0) - (w.paid || 0), 0))}</div></label>
    <label class="field"><span>Data limite de pagamento</span><input class="input" type="date" id="w-date" value="${w.deadline || ''}"></label>
    <label class="field full"><span>Observações</span><input class="input" id="w-notes" value="${esc(w.notes || '')}" placeholder="Opcional"></label></div>
    ${w.payments?.length ? `<div><div class="small muted" style="font-weight:600;margin-bottom:6px">Pagamentos registrados</div>${w.payments.map(x => `<div class="row between small" style="padding:4px 0"><span>${dateBR(x.date)}</span><b class="num">${money(x.amount)}</b></div>`).join('')}</div>` : ''}</div>
    <div class="modal-foot">${id ? '<button class="btn danger" id="w-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="w-ok">Salvar</button></div>`);
  const upd = () => { m.querySelector('#w-left').textContent = money(Math.max(parseMoney(val(m, '#w-total')) - parseMoney(val(m, '#w-paid')), 0)); };
  m.querySelector('#w-total').addEventListener('input', upd); m.querySelector('#w-paid').addEventListener('input', upd);
  m.querySelector('#w-del')?.addEventListener('click', () => confirmModal(`Excluir “${esc(w.what)}”?`, 'Excluir', () => del('casa', 'wedding', id)));
  m.querySelector('#w-ok').addEventListener('click', () => {
    const what = val(m, '#w-what').trim(); if (!what) return toast('Diga o que é o item');
    put('casa', 'wedding', { ...w, what, supplier: val(m, '#w-sup').trim(), total: parseMoney(val(m, '#w-total')), paid: parseMoney(val(m, '#w-paid')), deadline: val(m, '#w-date'), notes: val(m, '#w-notes').trim() });
    closeModal(); render();
  });
}
function openWeddingPay(id) {
  const w = getItem('casa', 'wedding', id), st = weddingStatus(w);
  const m = openModal(`${modalHead(`Pagar · ${esc(w.what)}`)}<div class="modal-body stack">
    ${moneyField('wp-amount', st.left, { big: true })}
    <label class="field"><span>Data do pagamento</span><input class="input" type="date" id="wp-date" value="${todayISO()}"></label>
    <p class="small muted">Falta ${money(st.left)}. Este pagamento fica só na aba Casamento e não mexe no saldo da casa.</p></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wp-ok">Registrar pagamento</button></div>`, { sm: true });
  m.querySelector('#wp-ok').addEventListener('click', () => {
    const amount = parseMoney(val(m, '#wp-amount')); if (!(amount > 0)) return toast('Informe o valor');
    put('casa', 'wedding', { ...w, paid: round2((w.paid || 0) + amount), payments: [...(w.payments || []), { date: val(m, '#wp-date'), amount }] });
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
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  if ((m = s.match(/^(\d{1,2})[/.-](\d{4})$/))) return `${m[2]}-${pad(m[1])}-${pad(daysIn(`${m[2]}-${pad(m[1])}`))}`;
  return '';
}
function rowsToWedding(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(h => norm(h));
  const looksHeader = head.some(h => /(o que|item|descri|servi|fornec|total|valor|entrada|pago|data|limite|venc|prazo|falta)/.test(h));
  const find = re => head.findIndex(h => re.test(h));
  let col;
  if (looksHeader) {
    col = { what: find(/(o que|item|descri|servi|produto)/), supplier: find(/(fornec|empresa|contato|loja)/), total: find(/(total|valor|preco|orcamento)/), paid: find(/(entrada|pago|sinal|adiant)/), left: find(/(falta|restante|saldo|a pagar)/), deadline: find(/(data|limite|venc|prazo|ate)/) };
    if (col.what < 0) col.what = 0;
    rows = rows.slice(1);
  } else col = { what: 0, supplier: 1, total: 2, paid: 3, left: -1, deadline: 4 };
  const g = (r, i) => (i >= 0 ? r[i] || '' : '');
  return rows.map(r => {
    const total = parseMoney(g(r, col.total));
    let paid = parseMoney(g(r, col.paid));
    if (col.paid < 0 && col.left >= 0) paid = Math.max(total - parseMoney(g(r, col.left)), 0);
    return { what: g(r, col.what), supplier: g(r, col.supplier), total, paid, deadline: parseDateBR(g(r, col.deadline)), payments: [] };
  }).filter(w => w.what && (w.total > 0 || w.paid > 0));
}
function openWeddingImport() {
  let parsed = [];
  const m = openModal(`${modalHead('Importar planilha do casamento')}<div class="modal-body stack">
    <p class="small muted">Envie o PDF com os fornecedores, ou, no Excel ou no Google Planilhas, selecione as linhas (com o cabeçalho), copie e cole abaixo. Também dá para escolher um arquivo .csv. As colunas são reconhecidas pelo nome: <b>O que é, Fornecedor, Valor total, Entrada/Pago, Falta pagar, Data limite</b>.</p>
    <div class="row wrap"><label class="btn sm">${ic('file-up', 18)} Importar PDF<input type="file" id="wi-pdf" accept="application/pdf,.pdf" hidden></label><label class="btn sm line">${ic('file-text', 18)} Arquivo CSV<input type="file" id="wi-file" accept=".csv,.tsv,.txt,text/csv" hidden></label></div>
    <textarea class="input" id="wi-text" rows="7" placeholder="O que é;Fornecedor;Valor total;Entrada;Data limite&#10;Buffet;Sabor & Arte;25.000,00;5.000,00;10/05/2027"></textarea>
    <div id="wi-prev" class="small"></div></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="wi-ok" disabled>Importar</button></div>`);
  const prev = () => {
    parsed = rowsToWedding(parseTable(val(m, '#wi-text')));
    m.querySelector('#wi-ok').disabled = !parsed.length;
    m.querySelector('#wi-ok').textContent = parsed.length ? `Importar ${parsed.length} item(ns)` : 'Importar';
    m.querySelector('#wi-prev').innerHTML = parsed.length ? `<table class="simple"><tr><th>O que é</th><th>Fornecedor</th><th>Total</th><th>Pago</th><th>Data</th></tr>${parsed.slice(0, 8).map(w => `<tr><td>${esc(w.what)}</td><td>${esc(w.supplier)}</td><td class="num">${money(w.total)}</td><td class="num">${money(w.paid)}</td><td>${w.deadline ? dateBR(w.deadline) : '—'}</td></tr>`).join('')}</table>${parsed.length > 8 ? `<div class="muted">e mais ${parsed.length - 8}…</div>` : ''}` : (val(m, '#wi-text').trim() ? '<span class="neg">Não encontrei itens com valor. Confira se há uma coluna com o valor total.</span>' : '');
  };
  m.querySelector('#wi-text').addEventListener('input', prev);
  m.querySelector('#wi-file').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { toast('Para Excel, copie as células e cole aqui, ou salve como CSV.'); return; }
    m.querySelector('#wi-text').value = await f.text(); prev();
  });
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
  'all-tx': () => { UI.allTx = !UI.allTx; render(); },
  'src-new': () => openSource(UI.profile),
  'src-edit': d => openSource(UI.profile, d.src),
  'src-add': d => { const src = incomeSources(UI.profile).find(s => s.id === d.src); openTxForm({ type: 'receita', source: d.src, category: d.src === 'freela' ? 'freela' : 'outros_r', desc: src?.id === 'freela' ? '' : src?.name, proportional: src?.proportional !== false }); },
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
