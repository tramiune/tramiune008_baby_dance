/**
 * Đọc biến môi trường Cloudflare Worker (wrangler secret / vars).
 */

export function loadFirebaseServiceAccount(env) {
    const raw = env?.FIREBASE_SERVICE_ACCOUNT || env?.SERVICE_ACCOUNT;
    if (!raw) {
        throw new Error('Missing FIREBASE_SERVICE_ACCOUNT (wrangler secret put FIREBASE_SERVICE_ACCOUNT)');
    }
    try {
        return JSON.parse(raw);
    } catch {
        throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
    }
}

export function getTelegramCredentials(env) {
    const botToken = String(env?.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = String(env?.TELEGRAM_CHAT_ID || '').trim();
    if (!botToken || !chatId) return null;
    return { botToken, chatId };
}

export async function notifyTelegram(env, text, parseMode = 'HTML') {
    const tg = getTelegramCredentials(env);
    if (!tg) {
        console.warn('[Telegram] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set — skip notify');
        return;
    }
    try {
        await fetch(`https://api.telegram.org/bot${tg.botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: tg.chatId,
                text,
                parse_mode: parseMode
            })
        });
    } catch (err) {
        console.error('[Telegram] Notify error:', err.message);
    }
}

export function getR2TemplatesUrl(env) {
    return String(env?.R2_TEMPLATES_URL || '').trim();
}

export function getAppBrandName(env) {
    return String(env?.APP_BRAND_NAME || 'App').trim();
}
