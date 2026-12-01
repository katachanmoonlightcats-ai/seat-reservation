# 座席予約・受付管理 v3.0 — GitHub Pages + Cloudflare Workers / D1

## 構成
- `docs/`：GitHub Pages で公開する予約画面と管理画面。
- `worker/`：API、D1 データベースの初期化 SQL、Wrangler 設定。
- `tests/`：Node.js 22 の SQLite を用いた API 模擬テスト。Cloudflare 本番接続ではありません。

## 初回設定（Windows / CLI）
GitHub と Cloudflare の利用可能なアカウント、Node.js（Wrangler 対応版）が必要です。既存のカラオケやランキングの Worker/D1 を変更せず、専用のものを新規作成します。

1. ZIP を解凍し、GitHub で新しいリポジトリ（例 `seat-reservation`）を作ります。公開するのはコードだけです。予約者データ、パスワード、秘密鍵はアップロードしないでください。
2. 解凍したフォルダの `worker` をターミナルで開きます。
   ```sh
   npx wrangler@latest login
   npx wrangler@latest d1 create seat-reservation-db
   ```
   作成時に表示された database_id を `worker/wrangler.toml` の `REPLACE_WITH_DATABASE_ID` に貼ります。自動設定を尋ねられた場合は既存のファイルを上書きせず内容を確認してください。
3. `wrangler.toml` の `ALLOWED_ORIGIN` を自分の GitHub Pages のオリジン（例 `https://example.github.io`）に置き換えます。末尾スラッシュや `/seat-reservation` は含めません。独自ドメインの場合はその HTTPS オリジンを設定します。
4. `worker` フォルダ内で実行します。
   ```sh
   npx wrangler@latest d1 execute seat-reservation-db --remote --file=./schema.sql
   npx wrangler@latest deploy
   npx wrangler@latest secret put ADMIN_PASSWORD
   ```
   最後の入力画面で、推測しにくい12文字以上の固有のパスワードを入力します（GitHub に記載しない）。Worker URL を控えます。パスワード設定前は管理者ログインできません。
5. `docs/config.js` の `API_BASE` を Worker の実際の HTTPS URL に変更します（末尾スラッシュ不要）。
6. 解凍フォルダ内のファイル・フォルダを新規 GitHub リポジトリにアップロードします。`Settings → Pages → Build and deployment → Deploy from a branch` で `main` と `/docs` を選び保存します。
7. GitHub Pages の公開完了後、例として次の URL が使用できます（実際のアカウント名・リポジトリ名に読み替え）。
   - 予約画面 `https://example.github.io/seat-reservation/`
   - 管理画面 `https://example.github.io/seat-reservation/admin.html`
8. 管理画面にログインし、9区分の料金を入力して保存します。未設定区分は予約できません。0円も明示的に設定できます。
9. 本番配布前に、2台の端末で同じ空席を選び、予約確定して片方のみ成功すること、一般画面に他人の氏名が表示されないこと、受付/集金/取消/CSV を確認します。テスト予約は未受付・集金0円に戻して取り消してください。

## 運用
- 公開予約画面には氏名と選んだ座席・予約番号・料金を本人の確定時だけ返します。空席照会は座席番号・料金のみ。
- 座席IDの主キーと1つの条件付き INSERT で二重予約を拒否します。料金変更と予約の競合もチェックします。
- 管理者セッションは12時間有効、ページ再読込時はログインし直します。複数端末で受付する場合は更新の競合を検知します。
- 集金予定は予約時の料金の合計。現金実査は釣銭用の準備金を除いた額を入力してください。現金払いのみ想定。
- 管理者CSVは個人情報を含みます。GitHub や公開リンクに置かず、安全な場所で管理してください。保存期間を決め、不要になった予約データを適切に削除してください。
- GitHub Pages の同一オリジン上の別サイトにも注意し、信頼できないスクリプトを置かないでください。CORS は管理者認証の代わりではありません。
- 公開予約は名前のみで、本人確認・CAPTCHA・招待コードは未実装です。悪意ある大量予約対策が必要な場合は、公開前に招待コード等を追加してください。アカウント契約・個人情報の取扱いはイベント主催者が確認してください。
- 既存 v2 の SQLite からのデータ移行は含みません。新しい空のイベントとして開始します。

## テスト
`node --experimental-sqlite tests/test.mjs`（Node.js 22以降、node:sqlite 対応版）。構文検査、API の SQLite 模擬テスト済み。実際の Workers/D1 デプロイ、複数端末での通信、ブラウザ表示は未確認。

公式資料：https://developers.cloudflare.com/d1/get-started/
