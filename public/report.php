<?php
/**
 * report.php — レジ締め結果を LINE WORKS のトークグループに送信する中継スクリプト
 *
 * フロー:
 *   1. ブラウザ(レジ締め画面)から JSON { "text": "...報告本文..." } を POST で受け取る
 *   2. Service Account の秘密鍵で JWT(RS256) を作成
 *   3. JWT を access token に交換 (OAuth2.0 jwt-bearer)
 *   4. Bot API でグループ(チャンネル)にテキストメッセージを送信
 *
 * 認証情報は同じフォルダの report-config.php に記載する(このファイルには書かない)。
 */

header('Content-Type: application/json; charset=utf-8');

// ---- CORS(同一オリジン配信なら不要。別オリジンから呼ぶ場合のみ調整) ----
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-App-Token');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function respond($httpCode, $ok, $message, $extra = []) {
    http_response_code($httpCode);
    echo json_encode(array_merge(['ok' => $ok, 'message' => $message], $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, false, 'POST メソッドで呼び出してください。');
}

// ---- 設定読み込み ----
$configPath = __DIR__ . '/report-config.php';
if (!file_exists($configPath)) {
    respond(500, false, 'report-config.php が見つかりません。サーバーに設置してください。');
}
$config = require $configPath;

foreach (['client_id', 'client_secret', 'service_account', 'private_key', 'bot_id', 'channel_id'] as $key) {
    if (empty($config[$key])) {
        respond(500, false, "設定 {$key} が未入力です。report-config.php を確認してください。");
    }
}

// ---- 簡易トークンチェック(任意) ----
if (!empty($config['app_shared_token'])) {
    $sent = isset($_SERVER['HTTP_X_APP_TOKEN']) ? $_SERVER['HTTP_X_APP_TOKEN'] : '';
    if (!hash_equals((string)$config['app_shared_token'], (string)$sent)) {
        respond(401, false, '認証トークンが一致しません。');
    }
}

// ---- 入力取得 ----
$raw = file_get_contents('php://input');
$input = json_decode($raw, true);
if (!is_array($input) || !isset($input['text']) || trim($input['text']) === '') {
    respond(400, false, '送信本文(text)が空です。');
}
$text = $input['text'];
if (mb_strlen($text) > 9000) {
    $text = mb_substr($text, 0, 9000) . "\n…(省略)";
}

// ---- 1) JWT 作成(RS256) ----
function base64url($data) {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

$now = time();
$header  = ['alg' => 'RS256', 'typ' => 'JWT'];
$payload = [
    'iss' => $config['client_id'],
    'sub' => $config['service_account'],
    'iat' => $now,
    'exp' => $now + 3600,
];

$signingInput = base64url(json_encode($header, JSON_UNESCAPED_SLASHES))
              . '.' . base64url(json_encode($payload, JSON_UNESCAPED_SLASHES));

$privateKey = openssl_pkey_get_private($config['private_key']);
if ($privateKey === false) {
    respond(500, false, '秘密鍵の読み込みに失敗しました。private_key の値(改行含む)を確認してください。');
}
$signature = '';
if (!openssl_sign($signingInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
    respond(500, false, 'JWT の署名に失敗しました。');
}
$jwt = $signingInput . '.' . base64url($signature);

// ---- 2) access token 取得 ----
$tokenResp = httpRequest(
    'POST',
    'https://auth.worksmobile.com/oauth2/v2.0/token',
    ['Content-Type: application/x-www-form-urlencoded'],
    http_build_query([
        'assertion'     => $jwt,
        'grant_type'    => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        'client_id'     => $config['client_id'],
        'client_secret' => $config['client_secret'],
        'scope'         => 'bot',
    ])
);

if ($tokenResp['status'] !== 200) {
    respond(502, false, 'アクセストークンの取得に失敗しました。', ['detail' => $tokenResp['body']]);
}
$tokenData = json_decode($tokenResp['body'], true);
if (empty($tokenData['access_token'])) {
    respond(502, false, 'アクセストークンが空です。', ['detail' => $tokenResp['body']]);
}
$accessToken = $tokenData['access_token'];

// ---- 3) メッセージ送信 ----
$botId     = $config['bot_id'];
$channelId = $config['channel_id'];
$url = "https://www.worksapis.com/v1.0/bots/{$botId}/channels/{$channelId}/messages";

$sendResp = httpRequest(
    'POST',
    $url,
    [
        'Authorization: Bearer ' . $accessToken,
        'Content-Type: application/json',
    ],
    json_encode(['content' => ['type' => 'text', 'text' => $text]], JSON_UNESCAPED_UNICODE)
);

if ($sendResp['status'] === 200 || $sendResp['status'] === 201) {
    respond(200, true, 'LINE WORKS に報告を送信しました。');
}
respond(502, false, 'メッセージ送信に失敗しました。', [
    'status' => $sendResp['status'],
    'detail' => $sendResp['body'],
]);

// ---- 共通 HTTP 関数 ----
function httpRequest($method, $url, $headers, $body) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $resp = curl_exec($ch);
    if ($resp === false) {
        $err = curl_error($ch);
        curl_close($ch);
        respond(502, false, '外部APIへの接続に失敗しました: ' . $err);
    }
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return ['status' => $status, 'body' => $resp];
}
