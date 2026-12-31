# progress-setlog
進捗をsetlog形式で簡易的に記録するツール

## ファイル

- `index.html`：画面の骨組み（ボタン，タブ，各ページの枠）．スクリプトの読み込み順もここ．
- `css/style.css`：見た目．色は先頭の `:root` の変数でまとめて変えられる．
- `js/util.js`：日付・時刻の計算など，どこからも使う道具．
- `js/store.js`：設定と記録の持ち方，アカウント（db）と端末（localStorage）への保存・読み込み．
- `js/record.js`：記録ページ（時刻ごとの写真と文の欄，日付の切り替え）．
- `js/photo.js`：写真の縮小・アップロード・差し替え，保存容量の表示．
- `js/timeline.js`：全記録を時系列で並べるタイムライン．
- `js/viewer.js`：1件ずつ見る全画面表示（左右タップ・スワイプ・矢印キー）．
- `js/pages.js`：下のタブと `#timeline` などのURLでのページ切り替え．
- `js/work.js`：作業開始・終了ボタン．
- `js/settings.js`：記録欄を出す時間と音の設定．
- `js/notify.js`：作業中の毎時の合図（画面の帯，音，ブラウザ通知，PCアプリの通知）．
- `js/push.js`：プッシュ通知の登録（下の「スマホ・PCへの通知」）．
- `js/app.js`：起動処理．必ず最後に読み込む．

スクリプトは普通の `<script>` で上から順に読み込み，関数や変数はファイルをまたいで共有している．新しいファイルを足すときは `index.html` の `app.js` より前に1行加える．

## スマホ・PCへの通知（ページを閉じていても届く）

GitHub Pages で公開した版は，アプリとしてホーム画面に追加でき，作業中は毎時ちょうどに通知が届く（claude.ai のアーティファクト版では使えない）．

- `manifest.webmanifest`，`icons/`：ホーム画面に追加するための情報とアイコン．
- `sw.js`：サービスワーカー．通知を受け取って表示する．
- `js/push.js`：端末を通知サーバに登録し，作業開始・終了を伝える．
- `js/config.js`：通知サーバのURLとVAPIDの公開鍵（公開してよい値だけ）．
- `worker/`：通知サーバ（Cloudflare Workers）．公開の手順は `worker/README.md`．

iPhone は iOS 16.4 以降で，Safari の共有ボタンから「ホーム画面に追加」し，ホーム画面のアイコンから開いたときだけ通知を受け取れる．

## テスト

```
npm install
npm test
```

- `tests/unit.test.js`：日付の計算や記録の並べ方など，`js/util.js` と `js/store.js` の関数のテスト．
- `tests/page.test.js`：`index.html` を仮のブラウザ（jsdom）で開き，記録・写真・タイムライン・1件ずつの表示・作業開始と終了を一通り動かすテスト．
- GitHub Actions（`.github/workflows/test.yml`）で，push とプルリクのたびに同じテストが自動で走る．

## 変更の進め方（ブランチ → プルリク → マージ）

main には直接 push せず，作業ごとにブランチを作ってプルリクで出す．テストが通ったらマスターがマージする．

```
git switch main
git pull
git switch -c 作業の名前
# 編集して
npm test
git add -A
git commit -m "変更の内容"
git push -u origin 作業の名前
```

push したあと GitHub のリポジトリを開くと「Compare & pull request」が出るので，そこからプルリクを作る．テスト結果はプルリクの下の方に出る．マージしたら手元で `git switch main` と `git pull` をしてから次の作業を始める．

## 注意

- 保存先・写真・通知は claude.ai のアーティファクトの機能（`claude.use("db")` など）を使うため，ローカルで開くと「この端末だけに保存」の動きになり，写真は貼れない．
- アーティファクト「進捗セットログ」は，このリポジトリの main の最新版から更新する．
