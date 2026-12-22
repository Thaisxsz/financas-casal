'use strict';
/* =========================================================
   Nossas Finanças — núcleo: constantes, utilidades, dados,
   criptografia, armazenamento local e sincronização.
   ========================================================= */

const PEOPLE = ['thais', 'romulo'];
const PROFILES = {
  thais: { id: 'thais', name: 'Thaís', short: 'T', private: true },
  romulo: { id: 'romulo', name: 'Rômulo', short: 'R', private: true },
  casa: { id: 'casa', name: 'Nossa Casa', short: 'C', private: false },
};
const LOCK_AFTER_MS = 3 * 60 * 1000;

const EXP_CATS = {
  casa: [
    { id: 'moradia', name: 'Moradia/Financiamento', icon: 'house', color: '#5B8DEF' },
    { id: 'contas', name: 'Contas Fixas', icon: 'lightbulb', color: '#F4B740' },
    { id: 'streaming', name: 'Streamings', icon: 'tv', color: '#E8505B' },
    { id: 'alimentacao', name: 'Alimentação', icon: 'shopping-cart', color: '#3DB46D' },
    { id: 'manutencao', name: 'Manutenção e Lar', icon: 'wrench', color: '#A27B5C' },
    { id: 'lazer2', name: 'Lazer a Dois', icon: 'heart', color: '#9B6CD6' },
    { id: 'pets', name: 'Pets', icon: 'paw-print', color: '#FF8FA3' },
    { id: 'reserva', name: 'Reserva/Caixinhas', icon: 'piggy-bank', color: '#2BB0B8' },
    { id: 'outros', name: 'Outros', icon: 'package', color: '#9AA0A6' },
  ],
  pessoal: [
    { id: 'transporte', name: 'Gasolina/Transporte', icon: 'fuel', color: '#F28C38' },
    { id: 'alimentacao_p', name: 'Alimentação', icon: 'utensils', color: '#3DB46D' },
    { id: 'lazer', name: 'Lazer', icon: 'party-popper', color: '#9B6CD6' },
    { id: 'roupas', name: 'Roupas/Cuidados', icon: 'shirt', color: '#E86FA8' },
    { id: 'cursos', name: 'Cursos/Trabalho', icon: 'book-open', color: '#5B8DEF' },
    { id: 'assinaturas', name: 'Assinaturas', icon: 'headphones', color: '#E8505B' },
    { id: 'presentes', name: 'Presentes', icon: 'gift', color: '#F4B740' },
    { id: 'hobbies', name: 'Hobbies', icon: 'gamepad-2', color: '#2BB0B8' },
    { id: 'reserva_p', name: 'Caixinhas pessoais', icon: 'piggy-bank', color: '#1E9E8F' },
    { id: 'outros', name: 'Outros', icon: 'package', color: '#9AA0A6' },
    { id: 'contrib', name: 'Contribuição Casa', icon: 'house-heart', color: '#7FB89A', internal: true, hidden: true },
  ],
};
const INC_CATS = [
  { id: 'salario', name: 'Salário', icon: 'briefcase', color: '#3DB46D' },
  { id: 'freela', name: 'Freela', icon: 'laptop', color: '#5B8DEF' },
  { id: 'comissao', name: 'Comissão', icon: 'trending-up', color: '#9B6CD6' },
  { id: 'horaextra', name: 'Horas extras', icon: 'timer', color: '#2BB0B8' },
  { id: 'extra', name: 'Extra', icon: 'sparkles', color: '#F4B740' },
  { id: 'outros_r', name: 'Outras entradas', icon: 'coins', color: '#9AA0A6' },
  { id: 'repasse', name: 'Repasse recebido', icon: 'handshake', color: '#7FB89A', internal: true, hidden: true },
];
const FOOD_SUBS = ['Supermercado', 'Feira', 'Açougue', 'Padaria', 'Delivery'];
const FIXED_GROUPS = {
  consumo: { name: 'Contas de consumo', icon: 'lightbulb', cat: 'contas', suggestions: ['Água', 'Energia elétrica', 'Gás', 'Internet'] },
  assinatura: { name: 'Assinaturas e streamings', icon: 'tv', cat: 'streaming', suggestions: ['Netflix', 'Prime Video', 'Spotify', 'TV'] },
  financiamento: { name: 'Financiamento da casa', icon: 'landmark', cat: 'moradia', suggestions: ['Financiamento'] },
  outros: { name: 'Outros fixos', icon: 'receipt', cat: 'moradia', suggestions: ['Condomínio', 'IPTU', 'Seguro residencial', 'Diarista'] },
};
const PERSONAL_FIXED_GROUPS = {
  contas: { name: 'Contas e serviços', icon: 'lightbulb', cat: 'outros', suggestions: ['Celular', 'Academia', 'Plano de saúde', 'Terapia'] },
  assinatura: { name: 'Assinaturas', icon: 'tv', cat: 'assinaturas', suggestions: ['Spotify', 'Netflix', 'iCloud', 'ChatGPT'] },
  estudos: { name: 'Estudos e trabalho', icon: 'book-open', cat: 'cursos', suggestions: ['Curso', 'Faculdade', 'Software'] },
  outros: { name: 'Outros fixos', icon: 'receipt', cat: 'outros', suggestions: ['Seguro do carro', 'Parcela', 'Mesada'] },
};
const fixedGroups = p => (p === 'casa' ? FIXED_GROUPS : PERSONAL_FIXED_GROUPS);
/* divisão de gastos com outras pessoas: tx.split = [{id, name, amount, paid, paidDate}] */
const splitOpen = p => all(p, 'tx').flatMap(t => (t.split || []).filter(s => !s.paid).map(s => ({ s, t })));
const STORES = [
  { id: 'caixa', name: 'Habitação Caixa', domain: 'caixa.gov.br', color: '#005CA9', main: true, words: ['habitacao caixa', 'caixa economica', 'caixa'] },
  { id: 'amazon', name: 'Amazon', domain: 'amazon.com.br', color: '#232F3E', main: true, words: ['amazon'] },
  { id: 'mercadolivre', name: 'Mercado Livre', domain: 'mercadolivre.com.br', color: '#FFE600', main: true, words: ['mercado livre', 'mercadolivre'] },
  { id: 'shopee', name: 'Shopee', domain: 'shopee.com.br', color: '#EE4D2D', main: true, words: ['shopee', 'shoppe', 'xopi'] },
  { id: 'shein', name: 'Shein', domain: 'shein.com', color: '#111111', main: true, words: ['shein', 'xein'] },
  { id: 'magalu', name: 'Magazine Luiza', domain: 'magazineluiza.com.br', color: '#0086FF', main: true, words: ['magazine luiza', 'magalu'] },
  { id: 'ifood', name: 'iFood', domain: 'ifood.com.br', color: '#EA1D2C', main: true, words: ['ifood', 'i food', 'ifud'] },
  { id: 'spotify', name: 'Spotify', domain: 'spotify.com', color: '#1DB954', main: true, words: ['spotify'] },
  { id: 'supermercado', name: 'Supermercado', icon: 'shopping-cart', color: '#3DB46D', main: true, words: ['supermercado', 'mercado'] },
  { id: 'netflix', name: 'Netflix', domain: 'netflix.com', color: '#E50914', words: ['netflix'] },
  { id: 'primevideo', name: 'Prime Video', domain: 'primevideo.com', color: '#00A8E1', words: ['prime video', 'amazon prime'] },
  { id: 'uber', name: 'Uber', domain: 'uber.com', color: '#000000', words: ['uber'] },
  { id: 'app99', name: '99', domain: '99app.com', color: '#FFD100', words: ['noventa e nove', ' 99 '] },
  { id: 'posto', name: 'Posto de gasolina', icon: 'fuel', color: '#F28C38', words: ['posto', 'gasolina', 'combustível', 'combustivel'] },
  { id: 'farmacia', name: 'Farmácia', icon: 'pill', color: '#5B8DEF', words: ['farmácia', 'farmacia', 'drogaria'] },
];

/* ---------------- utilidades ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const pad = n => String(n).padStart(2, '0');
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function moneyField(id, value, { big = false, attrs = '', placeholder = '0,00' } = {}) {
  const v = value === '' || value == null || value === 0 ? '' : (typeof value === 'number' ? value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value));
  return big
    ? `<div class="amount-wrap"><span>R$</span><input class="amount-input num" id="${id}" inputmode="decimal" placeholder="0,00" value="${esc(v)}" autocomplete="off" ${attrs}></div>`
    : `<div class="money-wrap"><span>R$</span><input class="input num" ${id ? `id="${id}"` : ''} inputmode="decimal" placeholder="${placeholder}" value="${esc(v)}" autocomplete="off" ${attrs}></div>`;
}
const pct = n => `${(Number(n) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
function parseMoney(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : round2(n);
}
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
const curMonth = () => todayISO().slice(0, 7);
function addMonths(ym, n) { let [y, m] = ym.split('-').map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(m)}`; }
const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
function addMonthsToDate(iso, n) { const ym = addMonths(iso.slice(0, 7), n); const d = Math.min(Number(iso.slice(8, 10)), daysIn(ym)); return `${ym}-${pad(d)}`; }
function monthsBetween(a, b) { const [y1, m1] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); }
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const monthLabel = ym => { const [y, m] = ym.split('-'); return `${MONTHS[Number(m) - 1]} de ${y}`; };
const monthTitle = ym => monthLabel(ym).replace(/^./, c => c.toUpperCase());
const monthShort = ym => { const [y, m] = ym.split('-'); return `${MONTHS[Number(m) - 1].slice(0, 3)}/${y.slice(2)}`; };
const dateBR = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
function dayLabel(iso) {
  const t = todayISO();
  if (iso === t) return 'Hoje';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`) return 'Ontem';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
}
function hashColor(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const cols = ['#5B8DEF', '#E8505B', '#3DB46D', '#F28C38', '#9B6CD6', '#2BB0B8', '#E86FA8', '#A27B5C']; return cols[h % cols.length]; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------------- catálogo ---------------- */
const catKind = p => (p === 'casa' ? 'casa' : 'pessoal');
const userCats = p => (typeof DB !== 'undefined' && isOpen(p) ? all(p, 'cats') : []);
/* categorias padrão podem ser editadas ou excluídas por perfil (guardado em kv catEdits) */
const catEdits = p => (typeof DB !== 'undefined' && isOpen(p) ? kvGet(p, 'catEdits', {}) || {} : {});
const builtinCats = p => EXP_CATS[catKind(p)].filter(c => c.id !== 'outros').map(c => ({ ...c, ...(catEdits(p)[c.id] || {}), builtin: true }));
const expCats = p => [...builtinCats(p).filter(c => !c.deleted), ...userCats(p)];
function findCat(id) {
  const cur = typeof UI !== 'undefined' ? UI.profile : 'casa';
  const editsFor = c => { const ps = EXP_CATS.casa.includes(c) ? ['casa'] : [cur, ...PEOPLE].filter(p => p !== 'casa'); for (const p of ps) { const e = catEdits(p)[c.id]; if (e) return e; } return {}; };
  const base = [...EXP_CATS.casa, ...EXP_CATS.pessoal].find(c => c.id === id);
  if (base) { const e = editsFor(base); return { ...base, name: e.name || base.name, icon: e.icon || base.icon, color: e.color || base.color }; }
  return [...INC_CATS, ...['casa', ...PEOPLE].flatMap(userCats)].find(c => c.id === id) || { id, name: 'Outros', icon: 'package', color: '#9AA0A6' };
}
const customStores = () => (typeof DB !== 'undefined' ? all('casa', 'stores') : []);
const allStores = () => [...STORES, ...customStores()];
function findStore(idOrName) {
  if (!idOrName) return null;
  const list = allStores(), low = String(idOrName).toLowerCase();
  return list.find(s => s.id === idOrName) || list.find(s => s.name.toLowerCase() === low) || null;
}
function logoHTML(tx, cls = '') {
  const st = findStore(tx.store);
  const name = st ? st.name : (tx.store || tx.desc || findCat(tx.category).name);
  if (st && st.logo) return `<span class="logo ${cls}" title="${esc(st.name)}"><img alt="" src="${esc(st.logo)}" style="width:100%;height:100%;object-fit:cover"></span>`;
  if (st && st.custom) return `<span class="logo ${cls}" title="${esc(st.name)}" style="background:${esc(st.color || hashColor(st.name))}">${esc(st.name.trim()[0] || '?').toUpperCase()}</span>`;
  if (st && st.domain) {
    return `<span class="logo ${cls}" title="${esc(st.name)}" data-fb="${esc(st.name[0])}" data-fbc="${st.color}"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="https://www.google.com/s2/favicons?domain=${st.domain}&sz=64"></span>`;
  }
  if (st && st.icon) return `<span class="logo ${cls}" style="background:${st.color}1f;border-color:transparent;color:var(--ink)">${ic(st.icon, 18)}</span>`;
  if (tx.store) return `<span class="logo ${cls}" style="background:${hashColor(tx.store)}">${esc(tx.store.trim()[0] || '?').toUpperCase()}</span>`;
  const c = findCat(tx.category);
  return `<span class="logo ${cls}" style="background:${c.color}22;border-color:transparent;color:var(--ink)">${ic(c.icon, 18)}</span>`;
}
// Se a logo não carregar, mostra a inicial colorida.
document.addEventListener('error', e => {
  const img = e.target;
  if (img.tagName === 'IMG' && img.parentElement?.classList.contains('logo')) {
    const p = img.parentElement; p.style.background = p.dataset.fbc || '#999'; p.textContent = p.dataset.fb || '?';
  }
}, true);

/* ---------------- criptografia (PIN) ---------------- */
const te = new TextEncoder(), td = new TextDecoder();
function b64(buf) { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const randB64 = n => b64(crypto.getRandomValues(new Uint8Array(n)));
async function deriveKey(pin, salt) {
  const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptJSON(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function decryptJSON(key, env) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.ct));
  return JSON.parse(td.decode(pt));
}
async function sha(s) { return b64(await crypto.subtle.digest('SHA-256', te.encode(s))); }

/* ---------------- dados ----------------
   Cada "documento" tem coleções de itens {id, updatedAt, deleted?}.
   A fusão entre aparelhos é item a item: vence o mais recente.
   - casa: aberto para os dois (cartões, gastos fixos, lançamentos da casa…)
   - thais / romulo: criptografados com o PIN de cada um.            */
const COLLS = ['tx', 'cards', 'fixed', 'boxes', 'moves', 'kv', 'stores', 'wedding', 'cats', 'freela'];
const emptyDoc = () => Object.fromEntries(COLLS.map(c => [c, []]));
function mergeDocs(a, b) {
  const out = emptyDoc();
  for (const c of COLLS) {
    const m = new Map();
    for (const it of [...(a?.[c] || []), ...(b?.[c] || [])]) {
      const cur = m.get(it.id);
      if (!cur || (it.updatedAt || 0) > (cur.updatedAt || 0)) m.set(it.id, it);
    }
    out[c] = [...m.values()];
  }
  return out;
}
function seedCasa() {
  const d = emptyDoc();
  d.cards = [
    { id: 'card_thais', name: 'Cartão da Thaís', owner: 'thais', bank: '', last4: '', closingDay: 25, dueDay: 5, limit: 0, updatedAt: 1 },
    { id: 'card_romulo', name: 'Cartão do Rômulo', owner: 'romulo', bank: '', last4: '', closingDay: 25, dueDay: 5, limit: 0, updatedAt: 1 },
    { id: 'card_casa', name: 'Cartão Conjunto', owner: 'casa', bank: '', last4: '', closingDay: 25, dueDay: 5, limit: 0, updatedAt: 1 },
  ];
  return d;
}

const LS = {
  get(k, d) { try { const v = localStorage.getItem('fc:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem('fc:' + k, JSON.stringify(v)); },
  del(k) { localStorage.removeItem('fc:' + k); },
};

const DB = {
  casa: mergeDocs(seedCasa(), LS.get('casa', null)),
  env: { thais: LS.get('env:thais', null), romulo: LS.get('env:romulo', null) },
  priv: { thais: null, romulo: null },
  keys: { thais: null, romulo: null },
  pending: new Set(LS.get('pending', [])),
};

const docFor = p => (p === 'casa' ? DB.casa : DB.priv[p]);
const isOpen = p => p === 'casa' || !!DB.priv[p];
function all(p, coll) { const d = docFor(p); return d ? (d[coll] || []).filter(x => !x.deleted) : []; }
function getItem(p, coll, id) { return all(p, coll).find(x => x.id === id); }
function put(p, coll, item) {
  const d = docFor(p); if (!d) throw new Error('Perfil bloqueado');
  item.id = item.id || uid(); item.updatedAt = Date.now();
  if (!d[coll]) d[coll] = [];
  const i = d[coll].findIndex(x => x.id === item.id);
  if (i >= 0) d[coll][i] = item; else d[coll].push(item);
  markDirty(p); return item;
}
function del(p, coll, id) {
  const d = docFor(p); const i = d?.[coll]?.findIndex(x => x.id === id);
  if (i >= 0) { d[coll][i] = { id, deleted: true, updatedAt: Date.now() }; markDirty(p); }
}
function kvGet(p, k, def) { const it = all(p, 'kv').find(x => x.id === k); return it ? it.v : def; }
function kvSet(p, k, v) { const cur = all(p, 'kv').find(x => x.id === k); if (cur && JSON.stringify(cur.v) === JSON.stringify(v)) return; put(p, 'kv', { id: k, v }); }

/* ---------------- gravação ---------------- */
// Grava na hora: a casa direto no aparelho; o perfil pessoal é criptografado em seguida (fila).
let sealChain = Promise.resolve();
function markDirty(p) {
  DB.pending.add(p); LS.set('pending', [...DB.pending]);
  if (p === 'casa') LS.set('casa', DB.casa);
  else if (DB.priv[p]) sealChain = sealChain.then(async () => { if (!DB.priv[p]) return; publishIncome(p); await sealPersonal(p); LS.set('casa', DB.casa); }).catch(e => console.warn('seal', e));
  Sync.schedule(800);
}
async function saveNow() {
  await sealChain;
  for (const p of PEOPLE) if (DB.priv[p] && DB.pending.has(p)) { publishIncome(p); await sealPersonal(p); }
  LS.set('casa', DB.casa);
  LS.set('pending', [...DB.pending]);
  Sync.schedule(800);
}
const flush = () => { LS.set('casa', DB.casa); LS.set('pending', [...DB.pending]); if (Sync.enabled() && DB.pending.size) Sync.run(); };
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
async function sealPersonal(p) {
  if (!DB.priv[p] || !DB.keys[p]) return;
  const enc = await encryptJSON(DB.keys[p], DB.priv[p]);
  DB.env[p] = { v: 1, salt: DB.env[p].salt, ...enc, updatedAt: Date.now() };
  LS.set('env:' + p, DB.env[p]);
}
// Publica só o TOTAL de renda que entra na divisão (sem detalhes) no documento da casa.
function publishIncome(p) {
  const months = new Set(all(p, 'tx').filter(t => t.type === 'receita').map(txMonth));
  for (const k of all('casa', 'kv')) if (k.id.startsWith(`income:${p}:`)) months.add(k.id.split(':')[2]);
  for (const m of months) kvSet('casa', `income:${p}:${m}`, round2(personalIncome(p, m, true)));
}

/* ---------------- PIN / bloqueio ---------------- */
const hasPin = p => !!DB.env[p];
async function createPin(p, pin) {
  const salt = randB64(16);
  DB.keys[p] = await deriveKey(pin, salt);
  DB.priv[p] = emptyDoc();
  DB.env[p] = { v: 1, salt };
  await sealPersonal(p);
  DB.pending.add(p); LS.set('pending', [...DB.pending]);
  Sync.schedule(300);
}
async function tryDecrypt(p, pin) {
  const env = DB.env[p]; if (!env) return null;
  try { const key = await deriveKey(pin, env.salt); const doc = await decryptJSON(key, env); return { key, doc: mergeDocs(emptyDoc(), doc) }; }
  catch { return null; }
}
async function unlock(p, pin) {
  const r = await tryDecrypt(p, pin); if (!r) return false;
  DB.keys[p] = r.key; DB.priv[p] = r.doc; return true;
}
async function lock(p) {
  await sealChain;
  if (!DB.priv[p]) return;
  if (DB.pending.has(p)) { publishIncome(p); await sealPersonal(p); LS.set('casa', DB.casa); }
  DB.priv[p] = null; DB.keys[p] = null;
}
async function changePin(p, newPin) {
  const salt = randB64(16);
  DB.keys[p] = await deriveKey(newPin, salt);
  DB.env[p] = { v: 1, salt };
  await sealPersonal(p);
  DB.pending.add(p); Sync.schedule(200);
}
function resetPersonal(p) {
  DB.priv[p] = null; DB.keys[p] = null; DB.env[p] = null; LS.del('env:' + p);
  DB.pending.add(p); LS.set('pending', [...DB.pending]);
  Sync.wipe = Sync.wipe || new Set(); Sync.wipe.add(p); Sync.schedule(200);
}

/* ---------------- sincronização (Supabase) ---------------- */
const Sync = {
  cfg() {
    const base = window.FC_CONFIG || {};
    return { url: (LS.get('sb_url', '') || base.url || '').replace(/\/$/, ''), key: LS.get('sb_key', '') || base.key || '', household: LS.get('household', '') };
  },
  enabled() { const c = this.cfg(); return !!(c.url && c.key && c.household); },
  status: 'off', lastAt: 0, timer: null, busy: false,
  schedule(ms = 1000) { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms); },
  async rpc(fn, body) {
    const c = this.cfg();
    const r = await fetch(`${c.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: c.key, ...(c.key.startsWith('eyJ') ? { Authorization: `Bearer ${c.key}` } : {}), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  },
  setStatus(s) { this.status = s; const d = $('#sync-dot'); if (d) d.className = 'sync-dot ' + ({ ok: 'ok', err: 'err', busy: 'busy' }[s] || ''); },
  async run() {
    if (!this.enabled() || this.busy || !navigator.onLine) { if (!this.enabled()) this.setStatus('off'); return; }
    this.busy = true; this.setStatus('busy');
    const hh = this.cfg().household;
    let changed = false;
    try {
      const rows = await this.rpc('fc_get', { p_household: hh }) || [];
      const remote = Object.fromEntries(rows.map(r => [r.name, r.data]));
      // casa
      if (remote.casa) {
        const before = JSON.stringify(DB.casa);
        DB.casa = mergeDocs(DB.casa, remote.casa);
        if (JSON.stringify(DB.casa) !== before) changed = true;
      }
      if (DB.pending.has('casa') || !remote.casa) {
        const merged = await this.rpc('fc_put', { p_household: hh, p_name: 'casa', p_data: DB.casa });
        if (merged) DB.casa = mergeDocs(DB.casa, merged);
        DB.pending.delete('casa');
      }
      // pessoais (sempre criptografados)
      for (const p of PEOPLE) {
        if (this.wipe?.has(p)) { await this.rpc('fc_put', { p_household: hh, p_name: p, p_data: null }); this.wipe.delete(p); DB.pending.delete(p); continue; }
        const r = remote[p] && remote[p].ct ? remote[p] : null;
        const l = DB.env[p];
        if (r && (!l || r.updatedAt > (l.updatedAt || 0))) {
          if (DB.priv[p] && l && r.salt === l.salt) {
            try { const doc = await decryptJSON(DB.keys[p], r); const before = JSON.stringify(DB.priv[p]); DB.priv[p] = mergeDocs(DB.priv[p], doc); if (JSON.stringify(DB.priv[p]) !== before) { changed = true; } if (DB.pending.has(p)) await sealPersonal(p); else { DB.env[p] = r; LS.set('env:' + p, r); } }
            catch { /* chave diferente: tratado abaixo */ }
          } else if (DB.priv[p]) {
            // PIN foi trocado em outro aparelho: bloqueia para pedir o PIN novo.
            DB.env[p] = r; LS.set('env:' + p, r); DB.priv[p] = null; DB.keys[p] = null; DB.pending.delete(p); changed = true;
          } else if (!DB.pending.has(p) || !l) {
            DB.env[p] = r; LS.set('env:' + p, r); changed = true;
          }
        }
        if (DB.pending.has(p) && DB.env[p]?.ct) {
          await this.rpc('fc_put', { p_household: hh, p_name: p, p_data: DB.env[p] });
          DB.pending.delete(p);
        } else if (!r && DB.env[p]?.ct) {
          await this.rpc('fc_put', { p_household: hh, p_name: p, p_data: DB.env[p] });
        }
      }
      LS.set('casa', DB.casa); LS.set('pending', [...DB.pending]);
      if (typeof flushReceipts === 'function') await flushReceipts();
      this.lastAt = Date.now(); this.setStatus('ok'); this.lastError = '';
    } catch (e) {
      console.warn('sync', e); this.lastError = String(e.message || e); this.setStatus('err');
    } finally {
      this.busy = false;
    }
    if (changed && typeof render === 'function' && !document.querySelector('.overlay')) render();
  },
};
setInterval(() => { if (document.visibilityState === 'visible') Sync.run(); }, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.schedule(100); });
window.addEventListener('online', () => Sync.schedule(100));

/* ---------------- cálculos ---------------- */
const cardById = id => all('casa', 'cards').find(c => c.id === id);
function invoiceMonthFor(card, iso) {
  let closing = iso.slice(0, 7);
  if (Number(iso.slice(8, 10)) >= Number(card.closingDay || 1)) closing = addMonths(closing, 1);
  return Number(card.dueDay) > Number(card.closingDay) ? closing : addMonths(closing, 1);
}
const dueDateOf = (card, ym) => `${ym}-${pad(Math.min(Number(card.dueDay) || 10, daysIn(ym)))}`;
const txMonth = t => t.invoice || t.date.slice(0, 7);
function effDate(t) { if (t.invoice) { const c = cardById(t.payment); return c ? dueDateOf(c, t.invoice) : `${t.invoice}-10`; } return t.date; }
const sign = t => (t.type === 'receita' ? 1 : -1);

function balanceOf(txs, moves, untilISO = todayISO(), strictBefore = false) {
  const ok = d => (strictBefore ? d < untilISO : d <= untilISO);
  let b = sum(txs.filter(t => ok(effDate(t))), t => sign(t) * t.amount);
  b -= sum(moves.filter(m => ok(m.date) && m.kind !== 'rendimento'), m => (m.kind === 'guardar' ? m.amount : -m.amount));
  return round2(b);
}
const profileBalance = p => balanceOf(all(p, 'tx'), all(p, 'moves'));
function monthTx(p, ym) { return all(p, 'tx').filter(t => txMonth(t) === ym); }
function monthTotals(txs) { return { inc: round2(sum(txs.filter(t => t.type === 'receita'), t => t.amount)), exp: round2(sum(txs.filter(t => t.type === 'despesa'), t => t.amount)) }; }
function boxBalance(p, boxId, until) { return round2(sum(all(p, 'moves').filter(m => m.boxId === boxId && (!until || m.date <= until)), m => (m.kind === 'resgatar' ? -m.amount : m.amount))); }
function boxesTotal(p, until) { return round2(sum(all(p, 'boxes'), b => boxBalance(p, b.id, until))); }
function boxYield(p, ym) { return round2(sum(all(p, 'moves').filter(m => m.kind === 'rendimento' && m.date.slice(0, 7) === ym), m => m.amount)); }
function byCategory(txs) {
  const m = new Map();
  for (const t of txs.filter(t => t.type === 'despesa')) m.set(t.category, (m.get(t.category) || 0) + t.amount);
  return [...m.entries()].map(([id, v]) => ({ ...findCat(id), value: round2(v) })).sort((a, b) => b.value - a.value);
}
function personalIncome(p, ym, onlyProportional) {
  return sum(all(p, 'tx').filter(t => t.type === 'receita' && !findCat(t.category).internal && txMonth(t) === ym && (!onlyProportional || t.proportional !== false)), t => t.amount);
}
function fixedActiveIn(f, ym) {
  if (f.start && ym < f.start) return false;
  if (f.end && ym > f.end) return false;
  if (f.financing) { const n = monthsBetween(f.financing.first, ym) + 1; return n >= 1 && n <= f.financing.total; }
  return true;
}
const fixedNumber = (f, ym) => (f.financing ? monthsBetween(f.financing.first, ym) + 1 : null);
function houseTotal(ym) {
  const manual = kvGet('casa', 'houseBudget', null);
  if (manual != null && manual !== '' && Number(manual) > 0) return Number(manual);
  const fixed = sum(all('casa', 'fixed').filter(f => fixedActiveIn(f, ym)), f => f.amount);
  const extra = sum(['alimentacao', 'manutencao', 'lazer2', 'pets', 'outros', 'reserva'], c => kvGet('casa', 'budget:' + c, 0));
  return round2(fixed + extra);
}
function splitFor(ym) {
  const inc = Object.fromEntries(PEOPLE.map(p => [p, isOpen(p) ? round2(personalIncome(p, ym, true)) : Number(kvGet('casa', `income:${p}:${ym}`, 0))]));
  const total = inc.thais + inc.romulo;
  const share = total > 0 ? { thais: inc.thais / total, romulo: inc.romulo / total } : { thais: .5, romulo: .5 };
  const house = houseTotal(ym);
  return { inc, total, share, house, owe: { thais: round2(house * share.thais), romulo: round2(house * share.romulo) } };
}
function contributed(person, ym) {
  const tx = monthTx('casa', ym);
  const transfers = sum(tx.filter(t => t.type === 'receita' && t.category === 'repasse' && t.from === person), t => t.amount);
  const card = sum(tx.filter(t => t.type === 'despesa' && t.payment === `card_${person}`), t => t.amount);
  return { transfers: round2(transfers), card: round2(card), total: round2(transfers + card) };
}
function fixedStatus(f, ym, p = UI.profile) {
  const paid = all(p, 'tx').find(t => t.fixedId === f.id && t.fixedMonth === ym);
  if (paid) return { s: 'pago', tx: paid };
  const due = `${ym}-${pad(Math.min(Number(f.dueDay) || 10, daysIn(ym)))}`;
  return { s: due < todayISO() ? 'atrasado' : 'pendente', due };
}
function paymentLabel(id) {
  const c = cardById(id); if (c) return c.name;
  return { pix: 'Pix', debito: 'Débito', dinheiro: 'Dinheiro' }[id] || '—';
}
function paymentOptions(profile = UI.profile) {
  return [...all('casa', 'cards').filter(c => c.owner === profile).map(c => ({ id: c.id, name: c.name, owner: c.owner })), { id: 'pix', name: 'Pix' }, { id: 'debito', name: 'Débito' }, { id: 'dinheiro', name: 'Dinheiro' }];
}
