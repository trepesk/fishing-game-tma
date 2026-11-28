import { createHmac, timingSafeEqual } from "node:crypto";

export interface TgUser {
  id: number;
  first_name?: string;
  username?: string;
  language_code?: string;
}

const MAX_AGE_SEC = 24 * 3600;

/** Проверка подписи initData по документации Telegram Mini Apps. */
export function verifyInitData(initData: string, botToken: string, nowSec = Math.floor(Date.now() / 1000)): TgUser | null {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheck = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheck).digest();
  let given: Buffer;
  try { given = Buffer.from(hash, "hex"); } catch { return null; }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || nowSec - authDate > MAX_AGE_SEC) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "null") as TgUser | null;
    return user && typeof user.id === "number" ? user : null;
  } catch {
    return null;
  }
}

const SESSION_TTL_SEC = 12 * 3600;

export function signSession(userId: number, secret: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const body = `${userId}.${nowSec + SESSION_TTL_SEC}`;
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(token: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts as [string, string, string];
  const expected = createHmac("sha256", secret).update(`${id}.${exp}`).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < nowSec) return null;
  const n = Number(id);
  return Number.isSafeInteger(n) ? n : null;
}
