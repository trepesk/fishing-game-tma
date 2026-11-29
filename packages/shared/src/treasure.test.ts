import { describe, expect, it } from "vitest";
import { FISH } from "./data/fish";
import { REGIONS } from "./data/locations";
import { rng } from "./rng";
import { TREASURE, VALUABLES, VALUABLE_BY_ID, artifactPrice, rollTreasure, ticketTarget, ticketWorth } from "./treasure";
import { t } from "./i18n";

const common = FISH.find((f) => f.rarity === 1)!;

describe("rare finds", () => {
  it("every region has an artifact and a pass to its locked spot", () => {
    for (const r of REGIONS) {
      expect(VALUABLE_BY_ID[`art_${r.id}`]).toBeTruthy();
      expect(artifactPrice(`art_${r.id}`)).toBeGreaterThan(0);
      expect(ticketTarget(r.id)?.pearlFee).toBeGreaterThan(0);
      expect(ticketWorth(`ticket_${r.id}`, 100)).toBeGreaterThan(0);
    }
    expect(VALUABLES.length).toBe(REGIONS.length * 2);
  });

  it("artifacts get pricier in later regions", () => {
    expect(artifactPrice("art_worldsend")).toBeGreaterThan(artifactPrice("art_lakeland") * 20);
    expect(artifactPrice("mat_reed")).toBe(0);
  });

  it("drop rates match the table and stay rare", () => {
    const rand = rng(7);
    const n = 400_000;
    const got = { coins: 0, pearls: 0, art: 0, ticket: 0 };
    let pearls = 0;
    for (let i = 0; i < n; i++) {
      const x = rollTreasure("lakeland", common, 20, rand(), rand());
      if (!x) continue;
      if (x.kind === "coins") { got.coins++; expect(x.n).toBeGreaterThanOrEqual(100); expect(x.n).toBeLessThanOrEqual(240); }
      if (x.kind === "pearls") { got.pearls++; pearls += x.n; expect(x.n).toBeGreaterThanOrEqual(1); expect(x.n).toBeLessThanOrEqual(3); }
      if (x.kind === "item") got[x.id.startsWith("art_") ? "art" : "ticket"]++;
    }
    expect(got.coins / n).toBeCloseTo(TREASURE.coinBag, 3);
    expect(got.art / n).toBeCloseTo(TREASURE.artifact, 3);
    expect(got.ticket / n).toBeCloseTo(TREASURE.ticket, 3);
    expect(got.pearls / n).toBeCloseTo(TREASURE.pearlBag, 3);
    // Около 2 жемчужин в среднем за мешочек
    expect(pearls / got.pearls).toBeGreaterThan(1.7);
    expect(pearls / got.pearls).toBeLessThan(2.3);
  });

  it("rare fish raise the chances", () => {
    const rare = FISH.find((f) => f.rarity >= 5)!;
    expect(rollTreasure("lakeland", rare, 20, TREASURE.coinBag * 1.5 + 0.004, 0)).not.toBeNull();
    expect(rollTreasure("lakeland", common, 20, TREASURE.coinBag * 1.5 + 0.004, 0)).toBeNull();
  });

  it("has texts", () => {
    for (const k of ["valuables", "valuablesTip", "sellArtifact", "useTicket", "coinBag", "pearlBag", "artifact", "err_no_item"] as const) {
      expect(t("ru", k)).not.toBe(k);
      expect(t("en", k)).not.toBe(k);
    }
  });
});
