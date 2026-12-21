'use strict';
/* Comprovantes (fotos e PDFs).
   - Ficam fora do documento principal (que precisa ser pequeno), no IndexedDB do aparelho
     e, com a sincronização ligada, na tabela fc_files do Supabase.
   - Os do perfil pessoal são criptografados com uma chave guardada dentro do próprio perfil
     (que já é protegido pelo PIN). Os da casa ficam como os outros dados da casa:
     só quem tem o código da casa consegue ler. Nenhum comprovante fica em link público. */
const Files = {
  _db: null, serverMissing: false,
  idb() {
    if (this._db) return this._db;
    this._db = new Promise((res, rej) => {
      const r = indexedDB.open('fc-files', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return this._db;
  },
  async op(mode, fn) {
    const db = await this.idb();
    return new Promise((res, rej) => { const t = db.transaction('f', mode); const r = fn(t.objectStore('f')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); });
  },
  get(id) { return this.op('readonly', s => s.get(id)); },
  save(rec) { return this.op('readwrite', s => s.put(rec)); },
  list() { return this.op('readonly', s => s.getAll()); },
};

async function fileKey(p) {
  let raw = kvGet(p, 'filekey', null);
  if (!raw) { raw = randB64(32); kvSet(p, 'filekey', raw); }
  return crypto.subtle.importKey('raw', unb64(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
async function shrinkPhoto(file, max = 1400, q = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
/* Guarda um arquivo e devolve o id do comprovante. */
async function addReceipt(p, file) {
  let data, mime;
  if (/^image\//.test(file.type) || /\.(jpe?g|png|heic|webp)$/i.test(file.name)) { data = await shrinkPhoto(file); mime = 'image/jpeg'; }
  else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (file.size > 2.5e6) throw new Error('PDF grande demais (máx. 2,5 MB)');
    data = await readAsDataURL(file); mime = 'application/pdf';
  } else throw new Error('Envie uma foto ou um PDF');
  const id = 'rc_' + uid();
  const payload = p === 'casa' ? { plain: data } : await encryptJSON(await fileKey(p), { data });
  await Files.save({ id, owner: p, mime, name: file.name || '', payload, pending: true, at: Date.now() });
  Sync.schedule(500);
  return id;
}
async function receiptData(p, id) {
  let rec = await Files.get(id);
  if (!rec && Sync.enabled()) {
    try {
      const data = await Sync.rpc('fc_file_get', { p_household: Sync.cfg().household, p_id: id });
      if (data) { rec = { id, ...data, pending: false }; await Files.save(rec); }
    } catch (e) { console.warn('comprovante', e); }
  }
  if (!rec) return null;
  if (rec.payload.plain) return { mime: rec.mime, data: rec.payload.plain };
  if (!isOpen(rec.owner)) return null;
  const { data } = await decryptJSON(await fileKey(rec.owner), rec.payload);
  return { mime: rec.mime, data };
}
async function flushReceipts() {
  if (!Sync.enabled() || Files.serverMissing) return;
  const hh = Sync.cfg().household;
  for (const rec of (await Files.list()).filter(r => r.pending)) {
    try {
      await Sync.rpc('fc_file_put', { p_household: hh, p_id: rec.id, p_owner: rec.owner, p_data: { owner: rec.owner, mime: rec.mime, name: rec.name, payload: rec.payload, at: rec.at } });
      await Files.save({ ...rec, pending: false });
    } catch (e) {
      if (/fc_file_put|PGRST202|404/.test(String(e.message))) { Files.serverMissing = true; return; }
      console.warn('envio de comprovante', e); return;
    }
  }
}

/* Se o lançamento mudou de perfil, regrava os comprovantes para o novo dono (mesmo id). */
async function rehomeReceipts(ids, p) {
  for (const id of ids || []) {
    const rec = await Files.get(id); if (!rec || rec.owner === p) continue;
    const r = await receiptData(rec.owner, id); if (!r) continue;
    const payload = p === 'casa' ? { plain: r.data } : await encryptJSON(await fileKey(p), { data: r.data });
    await Files.save({ ...rec, owner: p, payload, pending: true });
  }
  Sync.schedule(500);
}

/* ---------- interface ---------- */
function receiptsHTML(ids, { edit = true, p = UI.profile } = {}) {
  return `<div class="rc-list" data-p="${p}">${(ids || []).map(id => `<span class="rc"><button type="button" class="rc-thumb" data-act="rc-view" data-id="${id}" data-p="${p}" aria-label="Ver comprovante">${ic('file-text', 18)}</button>${edit ? `<button type="button" class="rc-x" data-rc-rm="${id}" aria-label="Remover">${ic('x', 12)}</button>` : ''}</span>`).join('')}
    ${edit ? `<label class="rc-add">${ic('camera', 18)}<span>Comprovante</span><input type="file" accept="image/*,application/pdf" hidden></label>` : ''}</div>`;
}
/* Liga o campo de comprovantes: list é o array (mutável) de ids. */
function bindReceipts(root, p, list, onChange) {
  const box = root.querySelector('.rc-list'); if (!box) return;
  hydrateReceipts(box);
  box.querySelectorAll('[data-rc-rm]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); const i = list.indexOf(b.dataset.rcRm); if (i >= 0) list.splice(i, 1); onChange();
  }));
  box.querySelector('.rc-add input')?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { toast('Guardando comprovante…'); list.push(await addReceipt(p, f)); toast('Comprovante anexado'); onChange(); }
    catch (err) { toast(err.message || 'Não consegui anexar o arquivo'); }
  });
}
async function hydrateReceipts(scope = document) {
  for (const b of scope.querySelectorAll('.rc-thumb:not([data-ok])')) {
    b.dataset.ok = '1';
    try {
      const r = await receiptData(b.dataset.p, b.dataset.id);
      if (r && r.mime.startsWith('image/')) b.innerHTML = `<img src="${r.data}" alt="">`;
      else if (r) b.innerHTML = `${ic('file-text', 18)}<small>PDF</small>`;
      else b.classList.add('missing');
    } catch { b.classList.add('missing'); }
  }
}
async function openReceipt(p, id) {
  const r = await receiptData(p, id).catch(() => null);
  if (!r) return toast(Sync.enabled() ? 'Comprovante ainda não chegou neste aparelho' : 'Comprovante não encontrado neste aparelho');
  const blob = await (await fetch(r.data)).blob(), url = URL.createObjectURL(blob);
  const { m, close } = openSub(`${modalHead('Comprovante')}<div class="modal-body stack" style="align-items:center">
    ${r.mime.startsWith('image/') ? `<img src="${url}" alt="Comprovante" style="max-width:100%;max-height:70vh;border-radius:12px">` : `<div class="empty">${ic('file-text', 40)}<br>Comprovante em PDF</div>`}
    <a class="btn line" style="text-decoration:none" href="${url}" target="_blank" rel="noopener" download="comprovante.${r.mime === 'application/pdf' ? 'pdf' : 'jpg'}">${ic('download', 18)} Abrir / baixar</a></div>`);
  m.querySelector('[data-act=close]')?.addEventListener('click', e => { e.stopPropagation(); close(); URL.revokeObjectURL(url); });
}
Object.assign(ACTIONS, { 'rc-view': d => openReceipt(d.p || UI.profile, d.id) });
