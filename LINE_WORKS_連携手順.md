# クローズ業務報告 → LINE WORKS 連携 手順書

クローズ業務報告画面のフォームでチェック・入力し、「LINE WORKS に報告」ボタンを押すと、
内容を LINE WORKS の特定グループへ自動投稿します。

レジ締め報告（cash-breakdown）と同じ仕組み・**同じ報告先グループ**を使います。
認証情報（`report-config.php`）もレジ締めと同一の内容です。

## 仕組みの概要

```
ブラウザ(クローズ業務報告画面)
   │  報告ボタン → report.php に報告本文(テキスト)を送信
   ▼
report.php（サーバー：xserver / PHP）
   │  ① 秘密鍵で JWT を作成 → ② アクセストークンに交換 → ③ Bot API で送信
   ▼
LINE WORKS の指定トークグループに投稿
```

## A. LINE WORKS 側の準備

レジ締め報告で作成済みの **Bot・アプリ・報告先グループをそのまま流用** します。
`public/report-config.php` にはレジ締めと同じ認証情報が記入済みです。
別グループに送りたい場合のみ `channel_id` を変更してください。

## B. ビルドとデプロイ（xserver）

Next.js の静的エクスポートです。`npm run build` で `out/` を生成し、
FTP で `close-report/` にアップロードします（`next.config.js` の basePath は `/close-report`）。

```bash
cd close-report
npm install      # 初回のみ
npm run build    # → out/ が生成される
```

VS Code の SFTP 拡張（`.vscode/sftp.json`、context: out）で `out/` の中身を
`staff.tigre-kusatsu.com/.../close-report/` に同期します。

### 動作確認

1. `https://staff.tigre-kusatsu.com/close-report/` を開く
2. 営業日・報告者名を入力し、閉店作業の各項目をチェック
3. 必要に応じて備考を入力 →「LINE WORKS に報告」
4. グループにメッセージが届けば成功

## C. チェック項目の編集

`close-report.tsx` 冒頭の `CHECKLIST` 配列を編集すると、見出し（section）と
作業項目（items）を自由に増減できます。例：

```ts
const CHECKLIST = [
  { section: "レジ・金銭", items: ["レジ締め", "釣銭整理"] },
  { section: "清掃",       items: ["床清掃", "トイレ清掃"] },
]
```

店舗名や送信先トークンは同ファイル冒頭の `STORE_NAME` / `APP_SHARED_TOKEN` で調整します。

## D. 送信されるメッセージの例

```
【クローズ業務報告】TIGRE 草津
営業日: 2026/06/21
報告者: 山田
報告日時: 2026/06/21 23:30
──────────────
完了: 13 / 14 項目
──────────────
【閉店作業】
✅ ○○の確認
⬜ △△の対応
…
──────────────
⚠️ 未完了 (1件): △△の対応
──────────────
【備考・特記事項】
(本文)
```
