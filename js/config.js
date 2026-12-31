// 設定（公開してよい値だけ）
// 通知サーバ（Cloudflare Workers）を公開したら，ここに2つの値を書く．
// 秘密鍵や合言葉はここに書かない（リポジトリは誰でも見られる）．

// 例: "https://setlog-push.あなたのサブドメイン.workers.dev"
const PUSH_SERVER = "";
// worker/scripts/gen-vapid.mjs で作った「公開鍵」
const VAPID_PUBLIC_KEY = "";
