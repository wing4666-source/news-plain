/* ============================================================
   やさしいニュース — アプリ本体
   ・ハッシュルーティングの SPA
   ・記事データは news_data.js、基礎知識は basics_data.js、今週の流れは weekly_data.js
   ============================================================ */
(function () {
  'use strict';

  const META = window.NEWS_META;
  const ARTICLES = window.NEWS_ARTICLES.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const ARTICLE_MAP = {};
  ARTICLES.forEach((a) => { ARTICLE_MAP[a.id] = a; });
  const BASICS = window.BASICS_ARTICLES || [];
  const BASIC_MAP = {};
  BASICS.forEach((b) => { BASIC_MAP[b.id] = b; });
  const WEEKLY = window.WEEKLY_FLOW || { branches: [], connections: [], prevWeek: [] };
  const Diagrams = window.Diagrams;

  const CATS = ['社会', '経済', '政治', '国際', 'テクノロジー', '暮らし'];
  const CAT_COLOR = {
    '社会': '#2E8B57', '経済': '#1B6CA8', '政治': '#6B4EAA',
    '国際': '#C2571A', 'テクノロジー': '#0E8A8A', '暮らし': '#C23B6E'
  };
  const FONT_LABELS = ['小', '中', '大', '特大'];
  const FONT_SCALES = [0.92, 1, 1.12, 1.24];

  const LS_KEY = 'yasashii-news-state-v1';

  /* ---------------- ユーティリティ ---------------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  function ymd(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function parseDate(s) {
    const p = String(s).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function fmtJP(s, withYear) {
    const d = parseDate(s);
    const w = '日月火水木金土'[d.getDay()];
    if (withYear) return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日（' + w + '）';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + w + '）';
  }
  function fmtUpdated(iso) {
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return iso;
    return (+m[2]) + '月' + (+m[3]) + '日 ' + (+m[4]) + ':' + m[5];
  }
  const META_DATE = String(META.updatedAt).slice(0, 10);
  function isNew(a) {
    const diff = (parseDate(META_DATE) - parseDate(a.date)) / 86400000;
    return diff >= 0 && diff <= 2;
  }

  /* ---------------- 状態 ---------------- */
  function defaultState() {
    return {
      read: {}, saved: {}, understood: {}, quiz: {}, days: [],
      settings: { font: 1, theme: 'auto', furigana: true, kids: false }
    };
  }
  let state = defaultState();
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      state = Object.assign(defaultState(), s);
      state.settings = Object.assign({ font: 1, theme: 'auto', furigana: true, kids: false }, s.settings || {});
      state.read = s.read || {};
      state.saved = s.saved || {};
      state.understood = s.understood || {};
      state.quiz = s.quiz || {};
      state.days = Array.isArray(s.days) ? s.days : [];
    }
  } catch (e) { state = defaultState(); }

  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function markDay() {
    const t = ymd();
    if (!state.days.includes(t)) {
      state.days.push(t);
      if (state.days.length > 400) state.days = state.days.slice(-400);
    }
  }
  function calcStreak() {
    const set = new Set(state.days);
    const d = new Date();
    if (!set.has(ymd(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (set.has(ymd(d))) {
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  /* ---------------- 設定の反映 ---------------- */
  function resolveTheme() {
    const t = state.settings.theme;
    if (t === 'dark' || t === 'light') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function applySettings() {
    const root = document.documentElement;
    root.dataset.theme = resolveTheme();
    root.dataset.furigana = state.settings.furigana ? 'on' : 'off';
    root.dataset.kids = state.settings.kids ? 'on' : 'off';
    root.style.setProperty('--fs', String(FONT_SCALES[state.settings.font] || 1));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolveTheme() === 'dark' ? '#10141F' : '#FBF7EF');
    const fb = document.getElementById('furiganaBtn');
    if (fb) {
      fb.classList.toggle('is-on', !!state.settings.furigana);
      fb.setAttribute('aria-pressed', state.settings.furigana ? 'true' : 'false');
    }
    const kb = document.getElementById('kidsBtn');
    if (kb) {
      kb.classList.toggle('is-on', !!state.settings.kids);
      kb.setAttribute('aria-pressed', state.settings.kids ? 'true' : 'false');
    }
    const th = document.getElementById('themeBtn');
    if (th) th.textContent = resolveTheme() === 'dark' ? '☀' : '◐';
  }

  /* ---------------- テキスト処理（ふりがな・用語） ---------------- */
  /* 自動ふりがな辞書（furigana_dict.js）。長い言葉から順に探す。 */
  const FDICT = window.FURIGANA_DICT || {};
  const FDICT_BY_FIRST = {};
  Object.keys(FDICT).forEach(function (w) {
    const k = w.charAt(0);
    (FDICT_BY_FIRST[k] = FDICT_BY_FIRST[k] || []).push([w, FDICT[w]]);
  });
  Object.keys(FDICT_BY_FIRST).forEach(function (k) {
    FDICT_BY_FIRST[k].sort(function (a, b) { return b[0].length - a[0].length; });
  });
  const isKanjiCh = function (ch) { return /[\u4e00-\u9fff々]/.test(ch); };
  /* 「値上げ／ねあげ」→ 頭のかな・漢字の部分・送りがな に分ける */
  function splitOkuri(word, rt) {
    let w = word, r = rt, tail = '', head = '';
    while (w.length > 1 && r.length > 1) {
      const wc = w.charAt(w.length - 1), rc = r.charAt(r.length - 1);
      if (wc === rc && /[\u3040-\u309f]/.test(wc)) { tail = wc + tail; w = w.slice(0, -1); r = r.slice(0, -1); } else break;
    }
    while (w.length > 1 && r.length > 1) {
      const wc = w.charAt(0), rc = r.charAt(0);
      if (wc === rc && /[\u3040-\u309f]/.test(wc)) { head += wc; w = w.slice(1); r = r.slice(1); } else break;
    }
    return { head: head, core: w, rt: r, tail: tail };
  }
  function rubyTag(word, rt) {
    const p = splitOkuri(word, rt);
    return escapeHtml(p.head) + '<ruby>' + escapeHtml(p.core) + '<rt>' + escapeHtml(p.rt) + '</rt></ruby>' + escapeHtml(p.tail);
  }
  function ruby(str) {
    const raw = String(str == null ? '' : str);
    if (!state.settings.furigana) return escapeHtml(raw).replace(/《[^》]*》/g, '');
    let out = '';
    let i = 0;
    while (i < raw.length) {
      /* データに 漢字《かな》 と書いてあれば、それを優先する */
      if (isKanjiCh(raw.charAt(i))) {
        const m = /^([\u4e00-\u9fff々]{1,12})《([^》]+)》/.exec(raw.slice(i));
        if (m) { out += '<ruby>' + escapeHtml(m[1]) + '<rt>' + escapeHtml(m[2]) + '</rt></ruby>'; i += m[0].length; continue; }
        const cands = FDICT_BY_FIRST[raw.charAt(i)];
        if (cands) {
          let hit = null;
          for (let k = 0; k < cands.length; k++) {
            if (raw.substr(i, cands[k][0].length) === cands[k][0]) { hit = cands[k]; break; }
          }
          if (hit) { out += rubyTag(hit[0], hit[1]); i += hit[0].length; continue; }
        }
      }
      out += escapeHtml(raw.charAt(i));
      i++;
    }
    return out;
  }
  function rich(str) {
    if (str == null) return '';
    const parts = String(str).split(/(\[\[[^\]]+\]\])/g);
    return parts.map(function (p) {
      const m = p.match(/^\[\[([^\]]+)\]\]$/);
      if (m) {
        return '<button type="button" class="term" data-action="term" data-term="' + escapeHtml(m[1]) + '">' + escapeHtml(m[1]) + '</button>';
      }
      return ruby(p).replace(/\n/g, '<br>');
    }).join('');
  }
  function plain(str) {
    return String(str == null ? '' : str).replace(/《[^》]*》/g, '').replace(/\[\[|\]\]/g, '');
  }

  const TERM_MAP = {};
  function addTerms(list) {
    (list || []).forEach(function (t) {
      if (!TERM_MAP[t.term]) TERM_MAP[t.term] = t;
    });
  }
  ARTICLES.forEach(function (a) { addTerms(a.terms); });
  BASICS.forEach(function (b) { addTerms(b.terms); });

  /* ---------------- 共通パーツ ---------------- */
  const ICON = {
    bookmark: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
    speaker: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    arrow: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };

  function chip(cat) {
    const c = CAT_COLOR[cat] || '#5B6478';
    return '<span class="chip" style="--cat:' + c + '">' + escapeHtml(cat) + '</span>';
  }
  /* こども向け表示のときは kids 版の文章に差し替えたオブジェクトを返す */
  function viewOf(x) {
    if (!x || !state.settings.kids || !x.kids) return x;
    return Object.assign({}, x, x.kids);
  }
  function newBadge(a) { return isNew(a) ? '<span class="badge-new">NEW</span>' : ''; }
  function readBadge(a) { return state.read[a.id] ? '<span class="badge-read">既読</span>' : ''; }
  function savedFlag(a) { return state.saved[a.id] ? '<span class="saved-flag">あとで読む</span>' : ''; }

  function pickCard(a, i) {
    const v = viewOf(a);
    return '<a class="pick-card" href="#/article/' + encodeURIComponent(a.id) + '" style="--cat:' + (CAT_COLOR[a.category] || '#5B6478') + '">' +
      '<div class="pick-top"><span class="pick-num">' + pad2(i + 1) + '</span>' + chip(a.category) +
      '<span class="pick-date">' + fmtJP(a.date) + '</span>' + newBadge(a) + '</div>' +
      '<h3 class="pick-title">' + ruby(v.title) + '</h3>' +
      '<p class="pick-line">' + ruby(v.oneLine) + '</p>' +
      '<div class="pick-foot"><span>' + a.readMin + '分で読める</span><span class="sep">・</span><span>' + (state.read[a.id] ? '読了' : '未読') + '</span>' + savedFlag(a) + '</div>' +
      '</a>';
  }

  function articleCard(a) {
    const v = viewOf(a);
    return '<a class="acard" href="#/article/' + encodeURIComponent(a.id) + '" style="--cat:' + (CAT_COLOR[a.category] || '#5B6478') + '">' +
      '<div class="acard-top">' + chip(a.category) + '<span class="acard-date">' + fmtJP(a.date) + '</span>' + newBadge(a) + readBadge(a) + '</div>' +
      '<h3 class="acard-title">' + ruby(v.title) + '</h3>' +
      '<p class="acard-line">' + ruby(v.oneLine) + '</p>' +
      '<div class="acard-foot"><span>' + a.readMin + '分</span>' + savedFlag(a) + '<span class="acard-go">読む →</span></div>' +
      '</a>';
  }

  function archiveRow(a) {
    const v = viewOf(a);
    return '<a class="arow" href="#/article/' + encodeURIComponent(a.id) + '">' +
      '<span class="arow-date">' + fmtJP(a.date) + '</span>' +
      '<span class="arow-dot" style="background:' + (CAT_COLOR[a.category] || '#5B6478') + '"></span>' +
      '<span class="arow-title">' + ruby(v.title) + '</span>' +
      (state.read[a.id] ? '<span class="arow-read">既読</span>' : '') +
      '</a>';
  }

  /* ---------------- ホーム ---------------- */
  function renderHome() {
    const featured = (META.featured || []).map(function (id) { return ARTICLE_MAP[id]; }).filter(Boolean);
    const latest = ARTICLES.filter(function (a) { return !(META.featured || []).includes(a.id); }).slice(0, 6);
    const counts = {};
    CATS.forEach(function (c) { counts[c] = 0; });
    ARTICLES.forEach(function (a) { counts[a.category] = (counts[a.category] || 0) + 1; });

    let html = '';
    html += '<section class="hero">' +
      '<div class="hero-date">' + escapeHtml(META.edition || '') + ' ・ 更新 ' + fmtUpdated(META.updatedAt) + '</div>' +
      '<h1 class="hero-title">今日のニュースを、<br><em>3分</em>でわかりやすく。</h1>' +
      '<p class="hero-lead">子どもから大人まで、むずかしいニュースをわかりやすく解説。むずかしい漢字にはふりがな、言葉はタップで説明。</p>' +
      '<div class="hero-chips"><span class="hero-chip">今日のピック ' + featured.length + '本</span><span class="hero-chip">全' + ARTICLES.length + '本</span><span class="hero-chip">基礎知識 ' + BASICS.length + 'テーマ</span></div>' +
      '</section>';

    html += '<section class="section">' +
      '<div class="sec-head"><h2>今日の3分ニュース</h2><span class="sec-note">まずはこの' + featured.length + '本</span></div>' +
      '<div class="picks">' + featured.map(pickCard).join('') + '</div>' +
      '</section>';

    html += '<section class="section"><a class="week-teaser" href="#/week">' +
      '<div class="wt-left"><span class="wt-kicker">5分でわかる</span><div class="wt-title">今週の流れ</div><div class="wt-sub">' + escapeHtml(WEEKLY.weekLabel || '') + ' のニュースをつなげて見る</div></div>' +
      '<div class="wt-arrow">' + ICON.arrow + '</div></a></section>';

    html += '<section class="section">' +
      '<div class="sec-head"><h2>新着ニュース</h2><span class="sec-note">' + escapeHtml(META.edition || '') + '</span></div>' +
      '<div class="list">' + latest.map(articleCard).join('') + '</div>' +
      '<a class="more-link" href="#/find">すべての記事を見る →</a>' +
      '</section>';

    html += '<section class="section">' +
      '<div class="sec-head"><h2>カテゴリから探す</h2></div>' +
      '<div class="cat-grid">' + CATS.map(function (c) {
        return '<a class="cat-tile" style="--cat:' + CAT_COLOR[c] + '" href="#/find?cat=' + encodeURIComponent(c) + '">' +
          '<span class="cat-name">' + c + '</span><span class="cat-count">' + (counts[c] || 0) + '本</span></a>';
      }).join('') + '</div></section>';

    html += '<section class="section">' +
      '<div class="sec-head"><h2>バックナンバー</h2><span class="sec-note">過去の記事も読めます</span></div>' +
      '<div class="archive-list">' + ARTICLES.map(archiveRow).join('') + '</div>' +
      '</section>';

    return html;
  }

  /* ---------------- 記事ページ ---------------- */
  function quizFeedback(a, res) {
    const correct = res.correct;
    const ansText = escapeHtml(a.quiz.choices[a.quiz.answer]);
    return (correct
      ? '<div class="fb ok">正解！</div>'
      : '<div class="fb ng">おしい！ 正解は「' + ansText + '」</div>') +
      '<p class="fb-exp">' + escapeHtml(a.quiz.explain) + '</p>';
  }

  function renderQuiz(a) {
    const res = state.quiz[a.id];
    const answered = !!res;
    let html = '<section class="quiz" id="quiz">' +
      '<div class="quiz-kicker">理解度チェック</div>' +
      '<h2 class="quiz-q">' + rich(a.quiz.q) + '</h2>' +
      '<div class="quiz-opts">';
    a.quiz.choices.forEach(function (c, i) {
      let cls = 'quiz-opt';
      if (answered) {
        if (i === a.quiz.answer) cls += ' correct';
        else if (i === res.picked) cls += ' wrong';
      }
      html += '<button type="button" class="' + cls + '" data-action="quiz-opt" data-id="' + a.id + '" data-i="' + i + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="opt-mark">' + 'ABC'[i] + '</span><span class="opt-text">' + escapeHtml(c) + '</span></button>';
    });
    html += '</div><div class="quiz-feedback"' + (answered ? '' : ' hidden') + '>' + (answered ? quizFeedback(a, res) : '') + '</div>';
    html += '<div class="quiz-note">1問だけ。間違えても大丈夫、解説を読んでみよう。</div></section>';
    return html;
  }

  function relatedFor(a, n) {
    const scored = ARTICLES.filter(function (x) { return x.id !== a.id; }).map(function (x) {
      let s = 0;
      if (x.category === a.category) s += 2;
      (x.tags || []).forEach(function (t) { if ((a.tags || []).includes(t)) s += 3; });
      return { a: x, s: s };
    }).filter(function (x) { return x.s > 0; });
    scored.sort(function (p, q) { return q.s - p.s || (p.a.date < q.a.date ? 1 : -1); });
    return scored.slice(0, n || 3).map(function (x) { return x.a; });
  }

  function renderArticle(id) {
    const a = ARTICLE_MAP[id];
    if (!a) return renderNotFound();
    const v = viewOf(a);

    if (!state.read[id]) {
      state.read[id] = { at: Date.now() };
      saveState();
    }
    markDay();
    saveState();

    const idx = ARTICLES.findIndex(function (x) { return x.id === id; });
    const newer = idx > 0 ? ARTICLES[idx - 1] : null;
    const older = idx >= 0 && idx < ARTICLES.length - 1 ? ARTICLES[idx + 1] : null;
    const related = relatedFor(a, 3);
    const isSaved = !!state.saved[id];
    const isDone = !!state.understood[id];
    const ttsOk = ttsSupported();

    let html = '<article class="article" style="--cat:' + (CAT_COLOR[a.category] || '#5B6478') + '">';
    html += '<a class="back" href="#/find">← 記事一覧</a>';
    html += '<div class="crumbs">' + chip(a.category) + '<span class="crumb-date">' + fmtJP(a.date, true) + '</span>' + newBadge(a) + readBadge(a) + '</div>';
    html += '<h1 class="art-title">' + ruby(v.title) + '</h1>';
    html += '<div class="art-meta"><span>' + a.readMin + '分で読める</span><span class="sep">・</span><span>全' + ARTICLES.length + '本中 ' + (idx + 1) + '本目</span></div>';

    html += '<section class="oneline"><div class="oneline-k">ひとことで言うと</div><p>' + ruby(v.oneLine) + '</p></section>';

    html += '<div class="art-actions">' +
      '<button type="button" class="act-btn' + (isSaved ? ' is-on' : '') + '" data-action="save" data-id="' + a.id + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '">' + ICON.bookmark + '<span class="act-label">' + (isSaved ? '保存済み' : 'あとで読む') + '</span></button>';
    if (ttsOk) {
      html += '<button type="button" class="act-btn" data-action="tts" data-id="' + a.id + '">' + ICON.speaker + '<span class="tts-label">音声で聞く</span></button>';
    }
    html += '</div>';

    html += '<section class="block"><h2 class="block-h">3行まとめ</h2><ol class="summary">' +
      v.summary.map(function (s, i) {
        return '<li><span class="s-num">' + (i + 1) + '</span><p>' + rich(s) + '</p></li>';
      }).join('') + '</ol></section>';

    if (v.analogy) {
      html += '<section class="analogy"><div class="analogy-k">たとえると…</div><p>' + rich(v.analogy) + '</p></section>';
    }
    (a.diagrams || []).forEach(function (d) { html += Diagrams.render(d); });

    html += '<section class="block"><h2 class="block-h">なぜ大事なの？</h2><p class="body-p">' + rich(v.why) + '</p></section>';
    html += '<section class="block"><h2 class="block-h">私たちの生活にどう影響する？</h2><p class="body-p">' + rich(v.life) + '</p></section>';

    html += '<section class="remember"><div class="remember-k">これだけ覚えればOK</div><p>' + rich(v.remember) + '</p></section>';

    html += '<section class="block"><h2 class="block-h">わからない言葉</h2><div class="term-list">' +
      (a.terms || []).map(function (t) {
        return '<button type="button" class="term term-lg" data-action="term" data-term="' + escapeHtml(t.term) + '">' + escapeHtml(t.term) +
          (t.reading ? '<span class="term-rt">' + escapeHtml(t.reading) + '</span>' : '') + '</button>';
      }).join('') + '</div><p class="term-hint">記事の中で色のついた言葉をタップしても、意味が見られます。</p></section>';

    html += renderQuiz(a);

    html += '<section class="understood-wrap"><button type="button" class="understood-btn' + (isDone ? ' is-done' : '') + '" data-action="understood" data-id="' + a.id + '">' +
      (isDone ? 'わかった！ 済み' : 'わかった！') + '</button><p class="understood-note">' +
      (isDone ? 'この記事は「わかった」に記録されています。' : '押すと学習の記録に残ります。') + '</p></section>';

    html += '<section class="sources"><h2 class="block-h">出典・元情報</h2><ul>' +
      (a.sources || []).map(function (s) {
        return '<li><a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(s.label) + ' ↗</a></li>';
      }).join('') + '</ul><p class="src-note">事実は公開情報をもとに、やさしい言葉で書き直しています。くわしくは各リンク先をご覧ください。</p></section>';

    if (related.length) {
      html += '<section class="block related"><h2 class="block-h">あわせて読みたい</h2><div class="list">' + related.map(articleCard).join('') + '</div></section>';
    }

    html += '<div class="pn-row">' +
      (newer ? '<a class="pn-btn" href="#/article/' + encodeURIComponent(newer.id) + '"><span class="pn-k">← 新しい記事</span><span class="pn-t">' + ruby(shortTitle(newer)) + '</span></a>' : '<span></span>') +
      (older ? '<a class="pn-btn pn-right" href="#/article/' + encodeURIComponent(older.id) + '"><span class="pn-k">前の記事 →</span><span class="pn-t">' + ruby(shortTitle(older)) + '</span></a>' : '') +
      '</div>';

    html += '</article>';
    return html;
  }

  function shortTitle(a) {
    const t = plain(viewOf(a).title);
    return t.length > 22 ? t.slice(0, 22) + '…' : t;
  }

  /* ---------------- さがす ---------------- */
  const FIND = { q: '', cat: '', tab: 'all' };

  function syncFindFromParams(params) {
    FIND.cat = params.get('cat') || '';
    FIND.tab = params.get('tab') || 'all';
    FIND.q = params.get('q') || '';
  }

  function findHash() {
    const p = new URLSearchParams();
    if (FIND.cat) p.set('cat', FIND.cat);
    if (FIND.tab && FIND.tab !== 'all') p.set('tab', FIND.tab);
    if (FIND.q.trim()) p.set('q', FIND.q.trim());
    const qs = p.toString();
    return '#/find' + (qs ? '?' + qs : '');
  }

  function filterArticles() {
    let list = ARTICLES.slice();
    if (FIND.tab === 'saved') list = list.filter(function (a) { return state.saved[a.id]; });
    if (FIND.tab === 'read') list = list.filter(function (a) { return state.read[a.id]; });
    if (FIND.cat) list = list.filter(function (a) { return a.category === FIND.cat; });
    const q = FIND.q.trim().toLowerCase();
    if (q) {
      const words = q.split(/\s+/).filter(Boolean);
      list = list.filter(function (a) {
        const hay = [plain(a.title), a.oneLine, a.summary.join(' '), a.analogy || '', a.why, a.life, a.remember, a.category, (a.tags || []).join(' '),
          (a.kids ? [a.kids.title, a.kids.oneLine, (a.kids.summary || []).join(' '), a.kids.analogy || '', a.kids.why || '', a.kids.life || '', a.kids.remember || ''].join(' ') : ''),
          (a.terms || []).map(function (t) { return t.term + ' ' + (t.desc || ''); }).join(' ')].join(' ').toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      });
    }
    return list;
  }

  function findResultsHtml() {
    const list = filterArticles();
    if (!list.length) {
      let msg = '記事が見つかりませんでした。キーワードを変えてみてください。';
      if (FIND.tab === 'saved') msg = '「あとで読む」に保存した記事はまだありません。記事ページの「あとで読む」ボタンから追加できます。';
      if (FIND.tab === 'read') msg = 'まだ読んだ記事がありません。気になる記事をタップしてみましょう。';
      return '<div class="empty">' + msg + '</div>';
    }
    return list.map(articleCard).join('');
  }

  function renderFind(params) {
    syncFindFromParams(params);
    let html = '<div class="page-head"><h1>さがす</h1><p>カテゴリ・キーワード・保存から記事を探せます。</p></div>';

    html += '<div class="searchbox">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>' +
      '<input id="searchInput" type="search" inputmode="search" placeholder="キーワードで検索（例：日銀、年金、AI）" aria-label="記事を検索" value="' + escapeHtml(FIND.q) + '" autocomplete="off" />' +
      (FIND.q ? '<button type="button" class="search-clear" data-action="clear-q" aria-label="検索をクリア">×</button>' : '') +
      '</div>';

    html += '<div class="cat-chips">' +
      ['', ...CATS].map(function (c) {
        return '<button type="button" class="fchip' + (FIND.cat === c ? ' is-on' : '') + '" data-action="find-cat" data-cat="' + escapeHtml(c) + '">' + (c || 'すべて') + '</button>';
      }).join('') + '</div>';

    html += '<div class="tabs3">' +
      [['all', 'すべて'], ['saved', 'あとで読む'], ['read', '既読']].map(function (t) {
        return '<button type="button" class="tab3' + (FIND.tab === t[0] ? ' is-on' : '') + '" data-action="find-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';

    html += '<div class="result-count" id="resultCount">' + filterArticles().length + '本</div>';
    html += '<div class="list" id="findResults">' + findResultsHtml() + '</div>';
    return html;
  }

  function updateFindResults() {
    const res = document.getElementById('findResults');
    const cnt = document.getElementById('resultCount');
    if (res) res.innerHTML = findResultsHtml();
    if (cnt) cnt.textContent = filterArticles().length + '本';
    const box = document.querySelector('.searchbox');
    if (box) {
      const old = box.querySelector('.search-clear');
      if (FIND.q && !old) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'search-clear';
        b.setAttribute('data-action', 'clear-q');
        b.setAttribute('aria-label', '検索をクリア');
        b.textContent = '×';
        box.appendChild(b);
      } else if (!FIND.q && old) {
        old.remove();
      }
    }
  }

  /* ---------------- 基礎知識 ---------------- */
  function renderBasicsList() {
    let html = '<div class="page-head"><h1>社会人の基礎知識</h1><p>ニュースを読む前に知っておきたい仕組みを、1テーマ1図解でやさしく。</p></div>';
    html += '<div class="basics-grid">' + BASICS.map(function (b, i) {
      const v = viewOf(b);
      return '<a class="bcard" href="#/basics/' + encodeURIComponent(b.id) + '">' +
        '<span class="bcard-num">' + pad2(i + 1) + '</span>' +
        '<h3>' + ruby(b.title) + '</h3>' +
        '<p>' + ruby(v.oneLine) + '</p>' +
        '<span class="bcard-go">図解でわかる →</span></a>';
    }).join('') + '</div>';
    return html;
  }

  function renderBasicsDetail(id) {
    const b = BASIC_MAP[id];
    if (!b) return renderNotFound();
    const v = viewOf(b);
    let html = '<article class="article basics-article">';
    html += '<a class="back" href="#/basics">← 基礎知識にもどる</a>';
    html += '<div class="crumbs"><span class="basics-crumb">社会人の基礎知識</span></div>';
    html += '<h1 class="art-title">' + ruby(b.title) + '</h1>';
    if (b.kana) html += '<div class="basics-kana">' + escapeHtml(b.kana) + '</div>';
    html += '<section class="oneline"><div class="oneline-k">ひとことで言うと</div><p>' + rich(v.oneLine) + '</p></section>';
    if (v.analogy) html += '<section class="analogy"><div class="analogy-k">たとえると…</div><p>' + rich(v.analogy) + '</p></section>';
    html += Diagrams.render(b.diagram);
    html += '<section class="block"><h2 class="block-h">やさしく解説</h2>' +
      v.body.map(function (p) { return '<p class="body-p">' + rich(p) + '</p>'; }).join('') + '</section>';
    if (b.terms && b.terms.length) {
      html += '<section class="block"><h2 class="block-h">おぼえておきたい言葉</h2><div class="term-list">' +
        b.terms.map(function (t) {
          return '<button type="button" class="term term-lg" data-action="term" data-term="' + escapeHtml(t.term) + '">' + escapeHtml(t.term) +
            (t.reading ? '<span class="term-rt">' + escapeHtml(t.reading) + '</span>' : '') + '</button>';
        }).join('') + '</div></section>';
    }
    const rel = (b.related || []).map(function (rid) { return ARTICLE_MAP[rid]; }).filter(Boolean);
    if (rel.length) {
      html += '<section class="block related"><h2 class="block-h">この知識が使える記事</h2><div class="list">' + rel.map(articleCard).join('') + '</div></section>';
    }
    html += '<div class="pn-row"><a class="pn-btn" href="#/basics"><span class="pn-k">← 基礎知識一覧</span><span class="pn-t">ほかのテーマも見る</span></a></div>';
    html += '</article>';
    return html;
  }

  /* ---------------- 今週の流れ ---------------- */
  function renderWeek() {
    const weekArticles = ARTICLES.filter(function (a) { return a.date >= '2026-12-24'; });
    let html = '<div class="page-head"><h1>5分でわかる 今週の流れ</h1><p>' + escapeHtml(WEEKLY.weekLabel || '') + ' のニュースを、つながりで見る。</p></div>';
    html += '<figure class="dg dg-mind"><div class="dg-head"><span class="dg-kicker">マインドマップ</span><span class="dg-title">今週のニュースのつながり</span></div>' +
      '<div class="dg-svg">' + Diagrams.mindmap(WEEKLY) + '</div>' +
      '<figcaption>' + escapeHtml(WEEKLY.weekLabel || '') + ' の主なニュース。四角をタップすると記事に移動できます。</figcaption></figure>';

    html += '<section class="block"><h2 class="block-h">今週のつながり</h2>' +
      (WEEKLY.connections || []).map(function (c) {
        return '<div class="conn-card"><h3>' + ruby(c.title) + '</h3><p>' + ruby(c.text) + '</p><div class="conn-links">' +
          (c.articleIds || []).map(function (aid) {
            const a = ARTICLE_MAP[aid];
            return a ? '<a class="mini-link" href="#/article/' + encodeURIComponent(aid) + '">' + escapeHtml(shortTitle(a)) + ' →</a>' : '';
          }).join('') + '</div></div>';
      }).join('') + '</section>';

    html += '<section class="block"><h2 class="block-h">先週からの流れ</h2><ul class="prev-list">' +
      (WEEKLY.prevWeek || []).map(function (p) {
        return '<li><a href="#/article/' + encodeURIComponent(p.articleId) + '">' + ruby(p.text) + ' →</a></li>';
      }).join('') + '</ul></section>';

    html += '<section class="block"><h2 class="block-h">今週の記事</h2><div class="list">' + weekArticles.map(articleCard).join('') + '</div></section>';
    return html;
  }

  /* ---------------- きろく ---------------- */
  function renderMe() {
    const readIds = Object.keys(state.read);
    const savedIds = Object.keys(state.saved).sort(function (a, b) { return (state.saved[b].at || 0) - (state.saved[a].at || 0); });
    const quizIds = Object.keys(state.quiz);
    const quizCorrect = quizIds.filter(function (id) { return state.quiz[id].correct; }).length;
    const streak = calcStreak();
    const fontIdx = state.settings.font || 1;
    const ttsOk = ttsSupported();

    let html = '<div class="page-head"><h1>きろく</h1><p>読んだ記事と学習の記録。続けるほど、ニュースがわかるようになります。</p></div>';

    html += '<section class="stats-grid">' +
      '<div class="stat stat-main"><span class="stat-num">' + streak + '<small>日</small></span><span class="stat-label">連続学習</span></div>' +
      '<div class="stat"><span class="stat-num">' + readIds.length + '<small>/' + ARTICLES.length + '</small></span><span class="stat-label">読んだ記事</span></div>' +
      '<div class="stat"><span class="stat-num">' + Object.keys(state.understood).length + '</span><span class="stat-label">わかった！</span></div>' +
      '<div class="stat"><span class="stat-num">' + quizCorrect + '<small>/' + quizIds.length + '</small></span><span class="stat-label">クイズ正解</span></div>' +
      '</section>';

    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
    let dots = '';
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = ymd(d);
      const on = state.days.includes(key);
      dots += '<div class="day-dot' + (on ? ' is-on' : '') + '"><span class="dd-w">' + dayNames[d.getDay()] + '</span><span class="dd-c">' + (on ? '✓' : '') + '</span></div>';
    }
    html += '<section class="block"><h2 class="block-h">この7日間</h2><div class="week-dots">' + dots + '</div></section>';

    html += '<section class="block settings"><h2 class="block-h">読みやすさの設定</h2>' +
      '<div class="setting-row"><div><div class="set-t">文字サイズ</div><div class="set-s">いま：' + FONT_LABELS[fontIdx] + '</div></div>' +
      '<div class="seg">' + FONT_LABELS.map(function (l, i) {
        return '<button type="button" class="seg-btn' + (i === fontIdx ? ' is-on' : '') + '" data-action="set-font" data-i="' + i + '">' + l + '</button>';
      }).join('') + '</div></div>' +
      '<div class="setting-row"><div><div class="set-t">テーマ</div><div class="set-s">いま：' + (resolveTheme() === 'dark' ? 'ダーク' : 'ライト') + '（' + (state.settings.theme === 'auto' ? '端末に合わせる' : '手動') + '）</div></div>' +
      '<div class="seg">' + [['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']].map(function (t) {
        return '<button type="button" class="seg-btn' + (state.settings.theme === t[0] ? ' is-on' : '') + '" data-action="set-theme" data-theme="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="setting-row"><div><div class="set-t">ふりがな</div><div class="set-s">漢字の上に読みがなを表示</div></div>' +
      '<button type="button" class="switch' + (state.settings.furigana ? ' is-on' : '') + '" data-action="toggle-furigana" role="switch" aria-checked="' + (state.settings.furigana ? 'true' : 'false') + '" aria-label="ふりがな"><span></span></button></div>' +
      '<div class="setting-row"><div><div class="set-t">こども向け表示</div><div class="set-s">' + (state.settings.kids ? 'こども向け（小学生にもわかる言葉）で表示中' : '通常の文章（全世代にわかりやすい言葉）で表示中') + '</div></div>' +
      '<button type="button" class="switch' + (state.settings.kids ? ' is-on' : '') + '" data-action="toggle-kids" role="switch" aria-checked="' + (state.settings.kids ? 'true' : 'false') + '" aria-label="こども向け表示"><span></span></button></div>' +
      '<div class="setting-row"><div><div class="set-t">音声読み上げ</div><div class="set-s">' + (ttsOk ? 'この端末で使えます。記事ページの「音声で聞く」から。' : 'この端末は音声読み上げに対応していません。') + '</div></div></div>' +
      '</section>';

    html += '<section class="block"><h2 class="block-h">あとで読む</h2>';
    if (savedIds.length) {
      html += '<div class="list">' + savedIds.map(function (id) { return ARTICLE_MAP[id]; }).filter(Boolean).map(articleCard).join('') + '</div>';
    } else {
      html += '<div class="empty">保存した記事はまだありません。記事ページの「あとで読む」で追加できます。</div>';
    }
    html += '</section>';

    html += '<section class="block"><h2 class="block-h">読んだ記事</h2>';
    if (readIds.length) {
      html += '<div class="archive-list">' + ARTICLES.filter(function (a) { return state.read[a.id]; }).map(archiveRow).join('') + '</div>';
    } else {
      html += '<div class="empty">まだ読んだ記事がありません。</div>';
    }
    html += '</section>';

    html += '<section class="block"><h2 class="block-h">アプリについて</h2>' +
      '<p class="about-p">やさしいニュース ' + escapeHtml(META.version || '') + ' ・ 更新 ' + fmtUpdated(META.updatedAt) + '</p>' +
      '<p class="about-p">ホーム画面に追加すると、アプリのように開けます。一度開いたページはオフラインでも読めます。</p>' +
      '<button type="button" class="ghost-btn" data-action="reset">学習の記録をリセット</button></section>';

    return html;
  }

  function renderNotFound() {
    return '<div class="page-head"><h1>ページが見つかりません</h1><p>記事が移動または削除された可能性があります。</p></div>' +
      '<div class="empty"><a class="more-link" href="#/">ホームにもどる →</a></div>';
  }

  /* ---------------- ルーティング ---------------- */
  const view = document.getElementById('view');

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '') || '/';
    const qi = raw.indexOf('?');
    const path = qi >= 0 ? raw.slice(0, qi) : raw;
    const params = new URLSearchParams(qi >= 0 ? raw.slice(qi + 1) : '');
    return { path: path || '/', params: params };
  }

  function setActiveTab(tab) {
    document.querySelectorAll('.tabbar .tab').forEach(function (el) {
      el.classList.toggle('is-active', el.dataset.tab === tab);
    });
  }

  function route(keepScroll) {
    const y = window.scrollY;
    const p = parseHash();
    let html = '';
    let tab = 'home';
    if (p.path === '/') {
      html = renderHome(); tab = 'home';
    } else if (p.path.indexOf('/article/') === 0) {
      html = renderArticle(decodeURIComponent(p.path.slice('/article/'.length))); tab = 'home';
    } else if (p.path === '/find') {
      html = renderFind(p.params); tab = 'find';
    } else if (p.path === '/basics') {
      html = renderBasicsList(); tab = 'basics';
    } else if (p.path.indexOf('/basics/') === 0) {
      html = renderBasicsDetail(decodeURIComponent(p.path.slice('/basics/'.length))); tab = 'basics';
    } else if (p.path === '/week') {
      html = renderWeek(); tab = 'week';
    } else if (p.path === '/me') {
      html = renderMe(); tab = 'me';
    } else {
      html = renderNotFound();
    }
    if (state.settings.kids) {
      html = '<div class="kids-banner" role="status"><span>こども向け表示中（小学生にもわかる言葉）</span>' +
        '<button type="button" class="kids-back" data-action="toggle-kids">通常の文章に戻す</button></div>' + html;
    }
    view.innerHTML = html;
    setActiveTab(tab);
    applySettings();
    afterRender();
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    document.title = pageTitle(p);
  }

  function pageTitle(p) {
    const base = 'やさしいニュース';
    if (p.path.indexOf('/article/') === 0) {
      const a = ARTICLE_MAP[decodeURIComponent(p.path.slice('/article/'.length))];
      return a ? plain(viewOf(a).title) + ' | ' + base : base;
    }
    if (p.path === '/find') return 'さがす | ' + base;
    if (p.path === '/basics') return '社会人の基礎知識 | ' + base;
    if (p.path.indexOf('/basics/') === 0) {
      const b = BASIC_MAP[decodeURIComponent(p.path.slice('/basics/'.length))];
      return b ? b.title + ' | ' + base : base;
    }
    if (p.path === '/week') return '5分でわかる今週の流れ | ' + base;
    if (p.path === '/me') return 'きろく | ' + base;
    return base + ' — 3分でわかる、今日のニュース';
  }

  function afterRender() {
    const si = document.getElementById('searchInput');
    if (si) {
      si.addEventListener('input', function () {
        FIND.q = si.value;
        updateFindResults();
      });
      si.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          si.blur();
          if (history.replaceState) history.replaceState(null, '', findHash());
        }
      });
    }
  }

  function rerenderKeepScroll() {
    route(true);
  }

  /* ---------------- シート・トースト ---------------- */
  const sheet = document.getElementById('sheet');
  let toastTimer = null;

  function openSheet(inner) {
    sheet.innerHTML = '<div class="sheet-panel" role="dialog" aria-modal="true">' +
      '<button type="button" class="sheet-close" data-action="close-sheet" aria-label="閉じる">×</button>' + inner + '</div>';
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add('open'); });
  }
  function closeSheet() {
    sheet.classList.remove('open');
    setTimeout(function () {
      sheet.hidden = true;
      sheet.innerHTML = '';
    }, 220);
  }
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet) closeSheet();
  });

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function showTerm(term) {
    const t = TERM_MAP[term];
    let inner = '<div class="term-pop"><div class="term-pop-kicker">用語解説</div><h3>' + escapeHtml(term) + '</h3>';
    if (t) {
      if (t.reading) inner += '<div class="term-reading">' + escapeHtml(t.reading) + '</div>';
      inner += '<p>' + escapeHtml(t.desc) + '</p>';
    } else {
      inner += '<p>この言葉の説明は準備中です。</p>';
    }
    inner += '</div>';
    openSheet(inner);
  }

  /* ---------------- 音声読み上げ ---------------- */
  function ttsSupported() {
    return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }
  function resetTtsUi() {
    document.querySelectorAll('[data-action="tts"]').forEach(function (b) {
      b.classList.remove('is-speaking');
      const l = b.querySelector('.tts-label');
      if (l) l.textContent = '音声で聞く';
    });
  }
  function toggleTts(a, btn) {
    if (!ttsSupported()) {
      toast('この端末では音声読み上げが使えません');
      return;
    }
    const syn = window.speechSynthesis;
    if (syn.speaking || syn.pending) {
      syn.cancel();
      resetTtsUi();
      return;
    }
    const v = viewOf(a);
    const text = [
      plain(v.title), plain(v.oneLine), '3行まとめ。',
      v.summary.map(plain).join(' '),
      v.analogy ? ('たとえると。' + plain(v.analogy)) : '',
      'なぜ大事なの。', plain(v.why),
      '私たちの生活にどう影響するの。', plain(v.life),
      'これだけ覚えればOK。', plain(v.remember)
    ].join(' ');
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = 1.05;
      const voices = syn.getVoices ? syn.getVoices() : [];
      const ja = voices.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf('ja') === 0; })[0];
      if (ja) u.voice = ja;
      u.onend = resetTtsUi;
      u.onerror = function () { resetTtsUi(); };
      syn.speak(u);
      btn.classList.add('is-speaking');
      const l = btn.querySelector('.tts-label');
      if (l) l.textContent = '停止する';
      toast('音声で読み上げています');
    } catch (e) {
      toast('この端末では音声読み上げを使えませんでした');
    }
  }

  /* ---------------- クリック処理（委譲） ---------------- */
  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    const action = el.dataset.action;

    if (action === 'close-sheet') {
      closeSheet();
      return;
    }
    if (action === 'term') {
      showTerm(el.dataset.term);
      return;
    }
    if (action === 'save') {
      const id = el.dataset.id;
      if (state.saved[id]) {
        delete state.saved[id];
        el.classList.remove('is-on');
        el.setAttribute('aria-pressed', 'false');
        const l = el.querySelector('.act-label');
        if (l) l.textContent = 'あとで読む';
        toast('あとで読むから削除しました');
      } else {
        state.saved[id] = { at: Date.now() };
        el.classList.add('is-on');
        el.setAttribute('aria-pressed', 'true');
        const l = el.querySelector('.act-label');
        if (l) l.textContent = '保存済み';
        toast('あとで読むに追加しました');
      }
      saveState();
      return;
    }
    if (action === 'quiz-opt') {
      const id = el.dataset.id;
      const a = ARTICLE_MAP[id];
      if (!a || state.quiz[id]) return;
      const picked = Number(el.dataset.i);
      const correct = picked === a.quiz.answer;
      state.quiz[id] = { picked: picked, correct: correct, at: Date.now() };
      markDay();
      saveState();
      const quizEl = el.closest('.quiz');
      if (quizEl) {
        quizEl.querySelectorAll('.quiz-opt').forEach(function (b, i) {
          b.disabled = true;
          if (i === a.quiz.answer) b.classList.add('correct');
          else if (i === picked) b.classList.add('wrong');
        });
        const fb = quizEl.querySelector('.quiz-feedback');
        if (fb) {
          fb.hidden = false;
          fb.innerHTML = quizFeedback(a, state.quiz[id]);
        }
      }
      toast(correct ? '正解！' : '記録しました。解説を読んでみよう');
      return;
    }
    if (action === 'understood') {
      const id = el.dataset.id;
      if (state.understood[id]) {
        delete state.understood[id];
        el.classList.remove('is-done');
        el.textContent = 'わかった！';
        const note = el.parentElement.querySelector('.understood-note');
        if (note) note.textContent = '押すと学習の記録に残ります。';
        toast('「わかった」を取り消しました');
      } else {
        state.understood[id] = { at: Date.now() };
        markDay();
        el.classList.add('is-done');
        el.textContent = 'わかった！ 済み';
        const note = el.parentElement.querySelector('.understood-note');
        if (note) note.textContent = 'この記事は「わかった」に記録されています。';
        toast('「わかった！」に記録しました');
      }
      saveState();
      return;
    }
    if (action === 'tts') {
      const a = ARTICLE_MAP[el.dataset.id];
      if (a) toggleTts(a, el);
      return;
    }
    if (action === 'font') {
      state.settings.font = ((state.settings.font || 1) + 1) % FONT_LABELS.length;
      saveState();
      applySettings();
      toast('文字サイズ：' + FONT_LABELS[state.settings.font]);
      return;
    }
    if (action === 'set-font') {
      state.settings.font = Number(el.dataset.i) || 0;
      saveState();
      applySettings();
      rerenderKeepScroll();
      return;
    }
    if (action === 'theme') {
      const next = resolveTheme() === 'dark' ? 'light' : 'dark';
      state.settings.theme = next;
      saveState();
      applySettings();
      toast(next === 'dark' ? 'ダークモードにしました' : 'ライトモードにしました');
      if (parseHash().path === '/me') rerenderKeepScroll();
      return;
    }
    if (action === 'set-theme') {
      state.settings.theme = el.dataset.theme;
      saveState();
      applySettings();
      rerenderKeepScroll();
      return;
    }
    if (action === 'toggle-furigana') {
      state.settings.furigana = !state.settings.furigana;
      saveState();
      applySettings();
      toast(state.settings.furigana ? 'ふりがなを表示します' : 'ふりがなを消しました');
      rerenderKeepScroll();
      return;
    }
    if (action === 'toggle-kids') {
      state.settings.kids = !state.settings.kids;
      saveState();
      applySettings();
      toast(state.settings.kids ? 'こども向け表示にしました' : '通常の文章にもどしました');
      rerenderKeepScroll();
      return;
    }
    if (action === 'find-cat') {
      FIND.cat = el.dataset.cat || '';
      if (history.replaceState) history.replaceState(null, '', findHash()); else location.hash = findHash();
      route(true);
      return;
    }
    if (action === 'find-tab') {
      FIND.tab = el.dataset.tab || 'all';
      if (history.replaceState) history.replaceState(null, '', findHash()); else location.hash = findHash();
      route(true);
      return;
    }
    if (action === 'clear-q') {
      FIND.q = '';
      const si = document.getElementById('searchInput');
      if (si) { si.value = ''; si.focus(); }
      updateFindResults();
      if (history.replaceState) history.replaceState(null, '', findHash());
      return;
    }
    if (action === 'reset') {
      if (window.confirm('読んだ記事・保存・クイズ・連続学習の記録をすべてリセットします。よろしいですか？')) {
        const settings = state.settings;
        state = defaultState();
        state.settings = settings;
        saveState();
        toast('学習の記録をリセットしました');
        route(true);
      }
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !sheet.hidden) closeSheet();
  });

  /* ---------------- オフライン表示 ---------------- */
  function updateOnline() {
    const bar = document.getElementById('offlineBar');
    if (bar) bar.hidden = navigator.onLine !== false;
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);

  /* ---------------- 起動 ---------------- */
  applySettings();
  updateOnline();
  window.addEventListener('hashchange', function () { route(false); });
  route(false);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* ignore */ });
    });
  }

  // テーマ自動追従
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = function () { if (state.settings.theme === 'auto') { applySettings(); } };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
})();
