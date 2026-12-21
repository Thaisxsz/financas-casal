'use strict';
/* Gráficos em SVG/HTML, sem dependências externas. */

function donutChart(items, { size = 220, thickness = 30, center = '', empty = false } = {}) {
  const total = sum(items, i => i.value);
  const r = (size - thickness) / 2, c = 2 * Math.PI * r, cx = size / 2;
  let off = 0;
  const arcs = total > 0 ? items.map(i => {
    const len = (i.value / total) * c;
    const gap = items.length > 1 ? Math.min(3, len * .3) : 0;
    const s = `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${i.color}" stroke-width="${thickness}" stroke-dasharray="${Math.max(len - gap, 0.01)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 ${cx} ${cx})" stroke-linecap="butt"><title>${esc(i.name)}: ${money(i.value)} (${pct(i.value / total * 100)})</title></circle>`;
    off += len; return s;
  }).join('') : `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="#eef0f3" stroke-width="${thickness}"/>`;
  if (empty) return `<div class="chart-wrap"><svg viewBox="0 0 ${size} ${size}" role="img">${arcs}</svg></div>`;
  return `<div class="chart-wrap"><svg viewBox="0 0 ${size} ${size}" role="img">${arcs}
    <text x="${cx}" y="${cx - 4}" text-anchor="middle" font-size="12" fill="#6b6e76">${esc(center || 'Total')}</text>
    <text x="${cx}" y="${cx + 18}" text-anchor="middle" font-size="17" font-weight="700" fill="#2f3033">${money(total)}</text></svg></div>`;
}

function legendHTML(items) {
  const total = sum(items, i => i.value) || 1;
  return `<div class="legend">${items.map(i => `<div class="legend-item"><span class="sw" style="background:${i.color}"></span><span class="grow ellipsis">${esc(i.name)}</span><span class="muted small num">${pct(i.value / total * 100)}</span><b class="num">${money(i.value)}</b></div>`).join('')}</div>`;
}

function budgetBars(rows) {
  if (!rows.length) return `<div class="empty">Defina um orçamento por categoria para comparar com o realizado.</div>`;
  const max = Math.max(...rows.map(r => Math.max(r.budget, r.actual)), 1);
  return `<div class="stack">${rows.map(r => {
    const over = r.budget > 0 && r.actual > r.budget;
    return `<div>
      <div class="row between small"><span class="row" style="gap:6px">${ic(r.icon, 16)} <b>${esc(r.name)}</b></span><span class="num ${over ? 'neg' : 'muted'}">${money(r.actual)} <span class="muted">/ ${r.budget ? money(r.budget) : 'sem orçamento'}</span></span></div>
      <div style="position:relative;height:22px;margin-top:6px">
        <div style="position:absolute;inset:0 auto 0 0;width:${r.budget / max * 100}%;background:${r.color}26;border-radius:8px"></div>
        <div title="Realizado ${money(r.actual)}" style="position:absolute;top:5px;bottom:5px;left:0;width:${r.actual / max * 100}%;background:${r.color};border-radius:6px"></div>
      </div></div>`;
  }).join('')}
  <div class="row small muted" style="gap:16px"><span class="row" style="gap:6px"><i style="width:14px;height:10px;border-radius:3px;background:#5B8DEF26;display:inline-block"></i>Orçado</span><span class="row" style="gap:6px"><i style="width:14px;height:6px;border-radius:3px;background:#5B8DEF;display:inline-block"></i>Realizado</span></div></div>`;
}

function lineChart(months, series) {
  const W = 640, H = 240, L = 54, R = 28, T = 16, B = 34;
  const all = series.flatMap(s => s.values);
  const max = Math.max(...all, 1);
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
  const x = i => L + (months.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (months.length - 1));
  const y = v => T + (H - T - B) * (1 - v / nice);
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(nice * f)}" y2="${y(nice * f)}" stroke="#eef0f3"/><text x="${L - 8}" y="${y(nice * f) + 4}" text-anchor="end" font-size="10" fill="#a3a6ad">${(nice * f / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k</text>`).join('');
  const labels = months.map((m, i) => `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#6b6e76">${monthShort(m)}</text>`).join('');
  const lines = series.map(s => {
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    const area = `M${x(0)},${y(0)} L${s.values.map((v, i) => `${x(i)},${y(v)}`).join(' L')} L${x(s.values.length - 1)},${y(0)} Z`;
    return `<path d="${area}" fill="${s.color}" opacity=".08"/><polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` +
      s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#fff" stroke="${s.color}" stroke-width="2.2"><title>${s.name} · ${monthLabel(months[i])}: ${money(v)}</title></circle>`).join('');
  }).join('');
  const legend = `<div class="row small" style="gap:16px;margin-top:8px">${series.map(s => `<span class="row" style="gap:6px"><i style="width:12px;height:12px;border-radius:4px;background:${s.color};display:inline-block"></i>${s.name}</span>`).join('')}</div>`;
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img">${grid}${labels}${lines}</svg></div>${legend}`;
}

function contributionChart(ym) {
  const sp = splitFor(ym);
  const rows = PEOPLE.map(p => ({ p, name: PROFILES[p].name, cota: sp.owe[p], feito: contributed(p, ym).total, share: sp.share[p], color: p === 'thais' ? '#e48aa6' : '#78a9de' }));
  const max = Math.max(...rows.map(r => Math.max(r.cota, r.feito)), 1);
  return `<div class="stack">${rows.map(r => `
    <div>
      <div class="row between"><span class="row"><span class="avatar ${r.p}">${PROFILES[r.p].short}</span><b>${r.name}</b><span class="muted small">${pct(r.share * 100)} da renda</span></span>
      ${r.feito >= r.cota && r.cota > 0 ? '<span class="pill ok">' + ic('check') + ' cota em dia</span>' : `<span class="pill pend">faltam ${money(Math.max(r.cota - r.feito, 0))}</span>`}</div>
      <div class="small muted" style="margin:8px 0 4px">Cota proporcional · ${money(r.cota)}</div>
      <div class="bar" style="height:12px"><i style="width:${r.cota / max * 100}%;background:${r.color}55"></i></div>
      <div class="small muted" style="margin:8px 0 4px">Transferiu/pagou · ${money(r.feito)}</div>
      <div class="bar" style="height:12px"><i style="width:${r.feito / max * 100}%;background:${r.color}"></i></div>
    </div>`).join('')}</div>`;
}

function barChart(months, series) {
  const W = 640, H = 250, L = 54, R = 14, T = 16, B = 34;
  const max = Math.max(...series.flatMap(s => s.values), 1);
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
  const slot = (W - L - R) / months.length, gap = Math.max(2, slot * .08);
  const bw = Math.min(16, (slot * .72 - gap) / series.length);
  const y = v => T + (H - T - B) * (1 - v / nice);
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(nice * f)}" y2="${y(nice * f)}" stroke="#eef0f3"/><text x="${L - 8}" y="${y(nice * f) + 4}" text-anchor="end" font-size="10" fill="#a3a6ad">${(nice * f / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k</text>`).join('');
  const bars = months.map((m, i) => {
    const cx = L + slot * i + slot / 2, start = cx - (bw * series.length + gap * (series.length - 1)) / 2;
    return series.map((s, k) => {
      const v = s.values[i], h = Math.max((H - T - B) * v / nice, v > 0 ? 2 : 0), x = start + k * (bw + gap);
      return `<rect x="${x}" y="${y(0) - h}" width="${bw}" height="${h}" rx="${Math.min(5, bw / 2)}" fill="${s.color}"><title>${s.name} · ${monthLabel(m)}: ${money(v)}</title></rect>`;
    }).join('') + `<text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#6b6e76">${monthShort(m)}</text>`;
  }).join('');
  const legend = `<div class="row small" style="gap:16px;margin-top:8px">${series.map(s => `<span class="row" style="gap:6px"><i style="width:12px;height:12px;border-radius:4px;background:${s.color};display:inline-block"></i>${s.name}</span>`).join('')}</div>`;
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img">${grid}${bars}</svg></div>${legend}`;
}
