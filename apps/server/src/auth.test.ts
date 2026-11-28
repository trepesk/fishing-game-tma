import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signSession, verifyInitData, verifySession } from "./auth";

const TOKEN = "123456:TEST-TOKEN";

function makeInitData(user: object, authDate: number, token = TOKEN): string {
  const p = new URLSearchParams({ auth_date: String(authDate), query_id: "q", user: JSON.stringify(user) });
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  p.set("hash", createHmac("sha256", secret).update(check).digest("hex"));
  return p.toString();
}

describe("verifyInitData", () => {
  const now = 1_800_000_000;
  it("accepts correctly signed data", () => {
    expect(verifyInitData(makeInitData({ id: 7, first_name: "A" }, now), TOKEN, now)?.id).toBe(7);
  });
  it("rejects data signed with another token", () => {
    expect(verifyInitData(makeInitData({ id: 7 }, now, "999:OTHER"), TOKEN, now)).toBeNull();
  });
  it("rejects tampered user", () => {
    const data = makeInitData({ id: 7 }, now).replace("%3A7", "%3A8");
    expect(verifyInitData(data, TOKEN, now)).toBeNull();
  });
  it("rejects stale data and garbage", () => {
    expect(verifyInitData(makeInitData({ id: 7 }, now - 2 * 86400), TOKEN, now)).toBeNull();
    expect(verifyInitData("hash=zz", TOKEN, now)).toBeNull();
    expect(verifyInitData("", TOKEN, now)).toBeNull();
  });
});

describe("session", () => {
  it("round-trips and rejects forgery and expiry", () => {
    const t = signSession(42, "s3cret-s3cret-s3cret", 1000);
    expect(verifySession(t, "s3cret-s3cret-s3cret", 1001)).toBe(42);
    expect(verifySession(t, "other-secret-other", 1001)).toBeNull();
    expect(verifySession(t.replace("42.", "43."), "s3cret-s3cret-s3cret", 1001)).toBeNull();
    expect(verifySession(t, "s3cret-s3cret-s3cret", 1000 + 13 * 3600)).toBeNull();
  });
});
