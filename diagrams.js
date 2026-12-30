/* ============================================================
   やさしいニュース — 図解（SVG）レンダラー
   データの diagram オブジェクトから、その場で SVG を組み立てる。
   外部画像は使わない。
   ============================================================ */
(function () {
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const INK = 'var(--ink)';
  const SUB = 'var(--sub)';
  const LINE = 'var(--dg-line)';
  const SOFT = 'var(--dg-soft)';
  const ACC = 'var(--accent)';

  const charW = (ch) => (ch.charCodeAt(0) > 255 ? 1 : 0.56);

  function tw(s, size) {
    let w = 0;
    for (const ch of String(s)) w += charW(ch) * size;
    return w;
  }

  function wrap(s, maxW, size) {
    const lines = [];
    let cur = '';
    let w = 0;
    for (const ch of String(s)) {
      const cw = charW(ch) * size;
      if (w + cw > maxW && cur) {
        lines.push(cur);
        cur = '';
        w = 0;
      }
      cur += ch;
      w += cw;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function truncate(s, maxW, size) {
    if (tw(s, size) <= maxW) return s;
    let out = '';
    let w = 0;
    for (const ch of String(s)) {
      const cw = charW(ch) * size;
      if (w + cw > maxW - size) break;
      out += ch;
      w += cw;
    }
    return out + '…';
  }

  function txt(x, y, s, o) {
    o = o || {};
    const attrs = [
      `x="${Math.round(x * 10) / 10}"`,
      `y="${Math.round(y * 10) / 10}"`,
      `font-size="${o.size || 12}"`,
      `font-weight="${o.weight || 500}"`,
      `fill="${o.fill || INK}"`
    ];
    if (o.anchor) attrs.push(`text-anchor="${o.anchor}"`);
    return `<text ${attrs.join(' ')}>${esc(s)}</text>`;
  }

  function svgOpen(h, label) {
    return `<svg viewBox="0 0 340 ${Math.round(h)}" role="img" aria-label="${esc(label || '図解')}" preserveAspectRatio="xMidYMid meet">`;
  }

  /* ---------- 対比（2枚のカード） ---------- */
  function compare(s) {
    const cy = 10;
    const ch = 92;
    const noteLines = s.note ? wrap(s.note, 310, 11).slice(0, 3) : [];
    const H = cy + ch + 22 + (s.arrowText ? 20 : 0) + noteLines.length * 16 + 10;
    let out = svgOpen(H, s.title);

    function card(x, item, col) {
      let v = String(item.value);
      let size = 26;
      while (tw(v, size) > 122 && size > 13) size -= 1;
      let g = `<rect x="${x}" y="${cy}" width="138" height="${ch}" rx="14" fill="${SOFT}"/>`;
      g += txt(x + 69, cy + 24, truncate(item.label, 124, 11), { size: 11, fill: SUB, anchor: 'middle', weight: 600 });
      g += txt(x + 69, cy + 58, v, { size, weight: 800, fill: col, anchor: 'middle' });
      if (item.sub) g += txt(x + 69, cy + 80, truncate(item.sub, 122, 10.5), { size: 10.5, fill: SUB, anchor: 'middle' });
      return g;
    }

    out += card(6, s.left, INK);
    out += card(196, s.right, s.right.color || ACC);

    const ay = cy + 46;
    out += `<line x1="152" y1="${ay}" x2="186" y2="${ay}" stroke="${ACC}" stroke-width="3" stroke-linecap="round"/>`;
    out += `<path d="M180 ${ay - 6} L190 ${ay} L180 ${ay + 6}" fill="none" stroke="${ACC}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;

    let y = cy + ch + 22;
    if (s.arrowText) {
      out += txt(170, y, s.arrowText, { size: 12.5, weight: 800, fill: ACC, anchor: 'middle' });
      y += 20;
    }
    noteLines.forEach((l, i) => {
      out += txt(170, y + i * 16, l, { size: 11, fill: SUB, anchor: 'middle' });
    });
    out += '</svg>';
    return out;
  }

  /* ---------- 流れ図（縦のステップ） ---------- */
  function flow(s) {
    const steps = s.steps || [];
    const parts = [];
    let y = 8;
    steps.forEach((st, i) => {
      const isAcc = !!st.accent;
      const col = st.color || ACC;
      const lab = wrap(st.label, 240, 13.5).slice(0, 2);
      const sub = st.sub ? wrap(st.sub, 240, 11).slice(0, 2) : [];
      const h = 14 + lab.length * 18 + (sub.length ? 4 + sub.length * 14 : 0) + 8;
      const fill = isAcc ? ACC : SOFT;
      const stroke = isAcc ? 'none' : LINE;
      parts.push(`<rect x="10" y="${y}" width="320" height="${h}" rx="14" fill="${fill}" stroke="${stroke}"/>`);
      if (!isAcc) parts.push(`<rect x="10" y="${y + 8}" width="5" height="${h - 16}" rx="2.5" fill="${col}"/>`);
      parts.push(`<circle cx="32" cy="${y + 22}" r="10" fill="${isAcc ? 'rgba(255,255,255,.28)' : col}"/>`);
      parts.push(`<text x="32" y="${y + 26}" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">${i + 1}</text>`);
      let ty = y + 27;
      lab.forEach((l) => {
        parts.push(txt(50, ty, l, { size: 13.5, weight: 700, fill: isAcc ? '#ffffff' : INK }));
        ty += 18;
      });
      sub.forEach((l) => {
        parts.push(txt(50, ty - 2, l, { size: 11, fill: isAcc ? 'rgba(255,255,255,.9)' : SUB }));
        ty += 14;
      });
      y += h;
      if (i < steps.length - 1) {
        parts.push(`<line x1="170" y1="${y + 3}" x2="170" y2="${y + 18}" stroke="${ACC}" stroke-width="2.5" stroke-linecap="round"/>`);
        parts.push(`<path d="M164 ${y + 14} L170 ${y + 22} L176 ${y + 14}" fill="none" stroke="${ACC}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);
        y += 26;
      }
    });
    const H = y + 8;
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- 年表（縦のタイムライン） ---------- */
  function timeline(s) {
    const rows = [];
    let y = 10;
    (s.items || []).forEach((it) => {
      const lab = wrap(it.label, 228, 13).slice(0, 2);
      const sub = it.sub ? wrap(it.sub, 228, 11).slice(0, 2) : [];
      const rh = 16 + lab.length * 18 + (sub.length ? 3 + sub.length * 14 : 0) + 10;
      rows.push({ it, lab, sub, y });
      y += rh;
    });
    const H = y + 4;
    if (!rows.length) return svgOpen(40, s.title) + '</svg>';
    const parts = [];
    parts.push(`<line x1="84" y1="${rows[0].y + 8}" x2="84" y2="${H - 16}" stroke="${LINE}" stroke-width="2"/>`);
    rows.forEach((r) => {
      const col = r.it.color || ACC;
      let dsz = 10.5;
      while (tw(r.it.date, dsz) > 64 && dsz > 8) dsz -= 0.5;
      parts.push(txt(70, r.y + 16, r.it.date, { size: dsz, weight: 800, fill: col, anchor: 'end' }));
      parts.push(`<circle cx="84" cy="${r.y + 12}" r="5.5" fill="${r.it.accent ? col : 'var(--card)'}" stroke="${col}" stroke-width="2.5"/>`);
      let ty = r.y + 16;
      r.lab.forEach((l) => {
        parts.push(txt(100, ty, l, { size: 13, weight: 700, fill: INK }));
        ty += 18;
      });
      r.sub.forEach((l) => {
        parts.push(txt(100, ty - 2, l, { size: 11, fill: SUB }));
        ty += 14;
      });
    });
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- 横棒グラフ（正負対応） ---------- */
  function bars(s) {
    const items = s.items || [];
    const vals = items.map((it) => it.value);
    const max = Math.max(0, ...vals);
    const min = Math.min(0, ...vals);
    const signed = !!s.signed || min < 0;
    const span = (max - min) || 1;
    const x0 = 100;
    const w = 180;
    const zero = x0 + (0 - min) / span * w;
    const rowH = 34;
    const top = 10;
    const H = top + items.length * rowH + 8;
    const parts = [];
    if (signed) parts.push(`<line x1="${zero}" y1="${top}" x2="${zero}" y2="${H - 8}" stroke="${LINE}" stroke-width="1.5" stroke-dasharray="3 3"/>`);
    items.forEach((it, i) => {
      const cy = top + i * rowH;
      const lines = wrap(it.label, 86, 11.5).slice(0, 2);
      const ly = cy + rowH / 2 + (lines.length === 1 ? 4 : -3);
      lines.forEach((l, j) => parts.push(txt(4, ly + j * 14, l, { size: 11.5, fill: INK, weight: 600 })));
      const v = it.value;
      let bx;
      let bw;
      if (v >= 0) {
        bx = zero;
        bw = (v / span) * w;
      } else {
        bw = (-v / span) * w;
        bx = zero - bw;
      }
      if (bw < 2 && v !== 0) bw = 2;
      parts.push(`<rect x="${bx}" y="${cy + 9}" width="${bw}" height="16" rx="4" fill="${it.color || ACC}"/>`);
      const disp = it.display != null ? it.display : (v + (s.unit || ''));
      parts.push(txt(336, cy + rowH / 2 + 4, disp, { size: 11.5, weight: 800, fill: v < 0 ? SUB : INK, anchor: 'end' }));
    });
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- 100%積み上げ棒（内訳） ---------- */
  function stack(s) {
    const items = s.items || [];
    const sum = items.reduce((a, b) => a + b.value, 0) || 1;
    const barY = 14;
    const barH = 46;
    const H = barY + barH + 18 + items.length * 23 + 6;
    const parts = [];
    let cx = 10;
    items.forEach((it) => {
      const segW = it.value / sum * 320;
      parts.push(`<rect x="${cx}" y="${barY}" width="${Math.max(segW - 2, 1)}" height="${barH}" rx="6" fill="${it.color || ACC}"/>`);
      const pct = Math.round(it.value / sum * 100);
      if (segW > 46) parts.push(txt(cx + segW / 2 - 1, barY + 28, pct + '%', { size: 12.5, weight: 800, fill: '#ffffff', anchor: 'middle' }));
      cx += segW;
    });
    let y = barY + barH + 18;
    items.forEach((it) => {
      parts.push(`<circle cx="16" cy="${y - 4}" r="5" fill="${it.color || ACC}"/>`);
      parts.push(txt(28, y, it.label, { size: 12, weight: 700, fill: INK }));
      parts.push(txt(336, y, it.display != null ? it.display : String(it.value), { size: 12, weight: 800, fill: INK, anchor: 'end' }));
      y += 23;
    });
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- 大きな数字カード ---------- */
  function stats(s) {
    const items = s.items || [];
    const n = items.length || 1;
    const gap = 8;
    const cw = (320 - (n - 1) * gap) / n;
    const H = 120;
    const parts = [];
    items.forEach((it, i) => {
      const x = 10 + i * (cw + gap);
      parts.push(`<rect x="${x}" y="10" width="${cw}" height="96" rx="14" fill="${SOFT}"/>`);
      let size = 22;
      const v = String(it.value);
      while (tw(v, size) > cw - 10 && size > 12) size -= 1;
      parts.push(txt(x + cw / 2, 56, v, { size, weight: 800, fill: it.color || ACC, anchor: 'middle' }));
      const lines = wrap(it.label, cw - 8, 11).slice(0, 2);
      lines.forEach((l, j) => parts.push(txt(x + cw / 2, 78 + j * 14, l, { size: 11, fill: SUB, anchor: 'middle' })));
    });
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- 折れ線グラフ ---------- */
  function line(s) {
    const pts = s.points || [];
    if (!pts.length) return svgOpen(40, s.title) + '</svg>';
    const vals = pts.map((p) => p.value);
    let max = Math.max(...vals);
    let min = Math.min(...vals);
    const pad = (max - min) * 0.18 || Math.abs(max) * 0.1 || 1;
    max += pad;
    min = Math.max(0, min - pad);
    const H = 192;
    const px0 = 54;
    const px1 = 322;
    const py0 = 32;
    const py1 = 150;
    const parts = [];

    function fmt(v) {
      if (max >= 10000) return (v / 10000).toFixed(1) + '万';
      if (max >= 100) return Math.round(v).toLocaleString('ja-JP');
      return v.toFixed(0);
    }
    for (let g = 0; g < 3; g++) {
      const gy = py0 + (py1 - py0) * g / 2;
      const gv = max - (max - min) * g / 2;
      parts.push(`<line x1="${px0}" y1="${gy}" x2="${px1}" y2="${gy}" stroke="${LINE}" stroke-width="1" ${g < 2 ? 'stroke-dasharray="3 3"' : ''}/>`);
      parts.push(txt(px0 - 6, gy + 4, fmt(gv), { size: 10, fill: SUB, anchor: 'end' }));
    }
    const X = (i) => px0 + (px1 - px0) * (pts.length === 1 ? 0.5 : i / (pts.length - 1));
    const Y = (v) => py1 - (v - min) / (max - min) * (py1 - py0);
    parts.push('<polyline fill="none" stroke="' + ACC + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' +
      pts.map((p, i) => X(i).toFixed(1) + ',' + Y(p.value).toFixed(1)).join(' ') + '"/>');
    pts.forEach((p, i) => {
      const x = X(i);
      const y = Y(p.value);
      const anchor = i === 0 ? 'start' : (i === pts.length - 1 ? 'end' : 'middle');
      const lx = Math.min(Math.max(x, 34), 326);
      parts.push(`<circle cx="${x}" cy="${y}" r="4.5" fill="${ACC}" stroke="var(--card)" stroke-width="2"/>`);
      const disp = p.display != null ? p.display : String(p.value);
      parts.push(txt(lx, y - 12, disp, { size: 10.5, weight: 800, fill: INK, anchor }));
      if (p.note) parts.push(txt(lx, y - 26, p.note, { size: 9.5, fill: SUB, anchor }));
      parts.push(txt(x, py1 + 20, p.label, { size: 10.5, fill: SUB, anchor }));
    });
    return svgOpen(H, s.title) + parts.join('') + '</svg>';
  }

  /* ---------- マインドマップ（今週の流れ） ---------- */
  function mindmap(weekly) {
    const branches = (weekly.branches || []).slice(0, 6);
    const H = 388;
    const rowsY = [20, 82, 144, 206, 268, 330];
    const nodeH = 42;
    const parts = [];
    const boxW = 116;
    const leftX = 2;
    const rightX = 222;
    const center = { x: 128, y: 176, w: 84, h: 62 };
    const ccy = center.y + center.h / 2;

    parts.push(txt(338, 12, 'タップで記事へ', { size: 9.5, fill: SUB, anchor: 'end' }));

    branches.forEach((b, i) => {
      const isLeft = i % 2 === 0;
      const x = isLeft ? leftX : rightX;
      const y = rowsY[i];
      const cy = y + nodeH / 2;
      const edgeX = isLeft ? x + boxW : x;
      if (isLeft) {
        parts.push(`<path d="M${center.x} ${ccy} C112 ${ccy} 114 ${cy} ${edgeX} ${cy}" fill="none" stroke="${b.color || ACC}" stroke-width="2" opacity=".65"/>`);
      } else {
        parts.push(`<path d="M${center.x + center.w} ${ccy} C228 ${ccy} 226 ${cy} ${edgeX} ${cy}" fill="none" stroke="${b.color || ACC}" stroke-width="2" opacity=".65"/>`);
      }
    });

    const centerLines = wrap(weekly.center.label, 78, 10.5).slice(0, 2);
    parts.push(`<rect x="${center.x}" y="${center.y}" width="${center.w}" height="${center.h}" rx="17" fill="${ACC}"/>`);
    let cty = center.y + (centerLines.length === 2 ? 23 : 28);
    centerLines.forEach((l) => {
      parts.push(txt(center.x + center.w / 2, cty, l, { size: 10.5, weight: 800, fill: '#ffffff', anchor: 'middle' }));
      cty += 14;
    });
    parts.push(txt(center.x + center.w / 2, center.y + center.h - 11, weekly.center.sub, { size: 8.5, fill: 'rgba(255,255,255,.92)', anchor: 'middle' }));

    branches.forEach((b, i) => {
      const isLeft = i % 2 === 0;
      const x = isLeft ? leftX : rightX;
      const y = rowsY[i];
      const col = b.color || ACC;
      const href = '#/article/' + encodeURIComponent((b.articleIds && b.articleIds[0]) || '');
      parts.push(`<a href="${href}" aria-label="${esc(b.title)} の記事を読む">`);
      parts.push(`<rect x="${x}" y="${y}" width="${boxW}" height="${nodeH}" rx="12" fill="${SOFT}" stroke="${LINE}"/>`);
      parts.push(`<rect x="${x + 4}" y="${y + 7}" width="5" height="${nodeH - 14}" rx="2.5" fill="${col}"/>`);
      parts.push(txt(x + 14, y + 18, truncate(b.title, 95, 11.5), { size: 11.5, weight: 700, fill: INK }));
      parts.push(txt(x + 14, y + 33, truncate(b.sub, 96, 9.5), { size: 9.5, fill: SUB }));
      parts.push('</a>');
    });

    return svgOpen(H, '今週のニュースのつながり') + parts.join('') + '</svg>';
  }

  function render(spec) {
    if (!spec) return '';
    let svg = '';
    switch (spec.kind) {
      case 'compare': svg = compare(spec); break;
      case 'flow': svg = flow(spec); break;
      case 'timeline': svg = timeline(spec); break;
      case 'bars': svg = bars(spec); break;
      case 'stack': svg = stack(spec); break;
      case 'stats': svg = stats(spec); break;
      case 'line': svg = line(spec); break;
      case 'mindmap': svg = mindmap(spec); break;
      default: svg = '';
    }
    if (!svg) return '';
    const head = spec.title
      ? `<div class="dg-head"><span class="dg-kicker">図解</span><span class="dg-title">${esc(spec.title)}</span></div>`
      : '';
    const cap = spec.caption ? `<figcaption>${esc(spec.caption)}</figcaption>` : '';
    return `<figure class="dg">${head}<div class="dg-svg">${svg}</div>${cap}</figure>`;
  }

  window.Diagrams = { render, mindmap, esc };
})();
