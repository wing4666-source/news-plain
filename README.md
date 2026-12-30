# やさしいニュース — 3分でわかる、今日のニュース

最近ニュースを見る時間がない人でも、1本3分・図解つきで「なんとなくわかる」まで持っていけるニュースアプリ（PWA）です。
社会・経済・政治・国際・テクノロジー・暮らしの6カテゴリを、やさしい言葉と図で読めます。

- 公開URL: https://wing4666-source.github.io/news-plain/
- リポジトリ: https://github.com/wing4666-source/news-plain
- 公開ブランチ: `gh-pages`（`main` も同じ内容に保つ）
- ビルド不要の静的サイト（HTML + CSS + 素の JavaScript）。そのまま GitHub Pages で動きます。

## できること

- **今日の3分ニュース**: トップに重要ニュースを5本（1本1〜2行のやさしい要約つき）
- **記事ページ**: 「ひとことで言うと」「3行まとめ」「なぜ大事なの？」「私たちの生活にどう影響する？」「これだけ覚えればOK」、SVG図解、タップで意味が出る用語解説、出典リンク
- **カテゴリ・検索・保存（あとで読む）・既読管理**
- **社会人の基礎知識**: 円・インフレ・税金・年金・社会保険・選挙・GDP・株価・AI・予算など11テーマを図解で
- **理解度チェック**: 各記事に3択クイズ1問。読んだ記事数・わかった数・連続学習日数（きろく画面）
- **5分でわかる今週の流れ**: 今週のニュースのつながりをマインドマップで
- **読みやすさ**: 文字サイズ4段階、ふりがな、ライト/ダーク、音声読み上げ（対応端末のみ）、オフライン閲覧、ホーム画面に追加（PWA）

## ファイル構成

| ファイル | 役割 |
|---|---|
| `index.html` | 画面の枠（ヘッダー・タブバー・読み込み順） |
| `styles.css` | デザイン（ライト/ダークは CSS 変数） |
| `app.js` | 画面切り替え・検索・保存/既読・クイズ・設定・読み上げ |
| `news_data.js` | **記事データ**（`NEWS_META` と `NEWS_ARTICLES`） |
| `basics_data.js` | 基礎知識コーナーのデータ（`BASICS_ARTICLES`） |
| `weekly_data.js` | 今週の流れのデータ（`WEEKLY_FLOW`） |
| `diagrams.js` | 図解SVGの描画エンジン |
| `sw.js` | Service Worker（オフライン用キャッシュ） |
| `manifest.json` | PWA設定（アプリ名・アイコン・色） |
| `icon.svg` / `icon-192.png` / `icon-512.png` | アプリアイコン |
| `RESEARCH_NOTES.md` | 取材メモ（記事の根拠と出典URL） |

## 記事を追加・更新する手順（随時更新）

データはすべて `news_data.js` にあります。**このファイルを書き換えるだけ**で記事が増えます。

1. `news_data.js` の `NEWS_ARTICLES` 配列に、既存の記事をコピーして新しい記事を追加（`id` は重複しない英小文字とハイフン）。
   - `date` は `YYYY-MM-DD`。`NEWS_META.updatedAt` より新しい日付の記事には自動で「新着」が付きます。
   - 図解は `diagrams` に1つ以上（`type` は `compare` / `flow` / `timeline` / `bars` / `stack` / `stats` / `line` / `mindmap`）。詳しい書き方は `diagrams.js` 冒頭のコメント参照。
   - 本文中の `[[用語]]` は用語ボタンに、`漢字《かな》` はふりがな付き文字になります。使う用語は必ず `terms` に登録してください。
   - クイズは `quiz`（`q` / `choices` / `answer` は正解の番号(0始まり) / `explain`）。
   - `sources` に必ず出典（ラベルとURL）を入れてください。事実は一次情報か信頼できる報道で確認し、丸写しせず自分の言葉で書きます。
2. `NEWS_META` の `updatedAt`（ISO日時）・`version`・`edition` を更新。トップの5本を変えるなら `featured` の `id` を並べ替えます。
3. `index.html` の末尾にある `?v=20261230-1` を全部新しい版に置き換える（例: `?v=20261231-1`）。
4. `sw.js` の `CACHE_NAME` の版も上げる（例: `'yasashii-news-v20261231-1'`）。
5. 週のまとめを更新するときは `weekly_data.js` の `WEEKLY_FLOW` を書き換えます（`center`、`branches` 最大6本、`connections`、`prevWeek`）。
6. 動作確認（`python3 -m http.server` で開く）→ コミット → `main` と `gh-pages` の両方に push。
   ```bash
   git add -A
   git commit -m "update: 2026-12-31号"
   git branch -f gh-pages main
   git push origin main gh-pages
   ```
   GitHub Pages は `gh-pages` ブランチのルートを公開しています。push 後1〜2分で反映されます。

## ローカルで動かす

```bash
python3 -m http.server 8080
# ブラウザで http://localhost:8080/
```
（Service Worker とオフライン機能は `http://localhost` か HTTPS でのみ動きます。）

## 注意していること

- 制度・税・年金などは「予算案の段階」「正式決定はいつか」を書き分け、断定しません。
- 医療・法律・投資の助言はしません。制度の説明にとどめています。
- 予想や見通しは「専門家の見方」「〜とみられる」と書き、事実と区別しています。
