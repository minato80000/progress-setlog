# 通知サーバ（Cloudflare Workers）

作業中だけ，毎時ちょうどに登録した端末へプッシュ通知を送る小さなサーバ．
秘密の値（合言葉 `APP_TOKEN` と `VAPID_PRIVATE_KEY`）はファイルに書かず，Cloudflare のシークレットに登録する（このリポジトリは誰でも見られるため）．

## はじめての公開（マスターの作業）

1. Cloudflare のアカウント（無料）を作る．
2. PC でこのフォルダに入り，Cloudflare にログインする．
   ```
   cd worker
   npx wrangler login
   ```
3. 記録用の KV を作り，表示された `id` を `wrangler.toml` の `id = "..."` に貼る（id は秘密ではない）．
   ```
   npx wrangler kv namespace create SETLOG
   ```
4. VAPID の鍵を作る．
   ```
   node scripts/gen-vapid.mjs
   ```
   - 公開鍵を `wrangler.toml` の `VAPID_PUBLIC_KEY` と，`../js/config.js` の `VAPID_PUBLIC_KEY` に貼る．
   - 秘密鍵はどこにも貼らず，次の手順で登録する．
5. サーバを公開する．表示された `https://setlog-push.〜.workers.dev` を `../js/config.js` の `PUSH_SERVER` に貼る．
   ```
   npx wrangler deploy
   ```
6. 秘密の値を登録する（それぞれ値を聞かれるので貼る）．
   ```
   npx wrangler secret put VAPID_PRIVATE_KEY
   npx wrangler secret put APP_TOKEN
   ```
   `APP_TOKEN` は自分で決める長い合言葉．アプリの設定画面で各端末に1回入れる．
7. `js/config.js` と `wrangler.toml` の変更をブランチ → プルリクで出してマージする．

## 動き

- `POST /subscribe`：端末を登録（最大10台）．
- `POST /work`：作業中かどうかを保存（アプリの作業開始・終了で自動で呼ばれる）．
- `POST /test`：登録した端末に今すぐテスト通知を送る．
- 毎時0分（`wrangler.toml` の `crons`）：作業中なら全端末に通知を送る．登録が切れた端末は消す．

どれも `Authorization: Bearer 合言葉` が要り，`ALLOWED_ORIGINS` のページからだけ呼べる．
