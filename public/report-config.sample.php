<?php
/**
 * report-config.sample.php — 認証情報テンプレート
 *
 * 使い方:
 *   1. このファイルを report-config.php という名前でコピー
 *   2. 下の各値を LINE WORKS Developer Console から取得した内容に書き換える
 *   3. report.php と同じフォルダ(サーバー上の cash-breakdown/)にアップロード
 *
 * ※ report-config.php は秘密情報なので Git にはコミットしません(.gitignore 済み)。
 * ※ private_key は「-----BEGIN PRIVATE KEY-----」から「-----END PRIVATE KEY-----」まで
 *    改行も含めてそのまま貼り付けてください。
 */

return [
    // Developer Console > アプリ > Client ID
    'client_id'       => 'XXXXXXXXXXXXXXXX',

    // Developer Console > アプリ > Client Secret
    'client_secret'   => 'XXXXXXXXXXXX',

    // Developer Console > アプリ > Service Account (例: xxxx.serviceaccount@example)
    'service_account' => 'xxxxxxxx.serviceaccount@your-domain',

    // Developer Console で発行した秘密鍵(Private Key)の中身をそのまま貼り付け
    'private_key'     => <<<'KEY'
-----BEGIN PRIVATE KEY-----
ここに秘密鍵の内容を貼り付け
-----END PRIVATE KEY-----
KEY,

    // Bot の管理画面 > Bot ID(数値)
    'bot_id'          => '2000000',

    // 送信先トークグループの「チャンネルID」(トークルームのメニューから確認可能)
    'channel_id'      => 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',

    // 任意: 簡易ないたずら防止トークン。空文字なら無効。
    // 値を設定する場合、cash-breakdown 側の APP_SHARED_TOKEN と同じ値にする。
    'app_shared_token' => '',
];
