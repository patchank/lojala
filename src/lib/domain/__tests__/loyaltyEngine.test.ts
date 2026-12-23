import assert from "node:assert/strict";
import test from "node:test";
import {
  applyStampsToMember,
  extractQrTokenFromInput,
  getLevelCardSize,
  resolveActiveLevel,
} from "../loyaltyEngine.ts";
import type { Business, StampCatalogItem } from "../types.ts";

const coffeeStamp: StampCatalogItem = {
  id: "coffee",
  name: "Coffee",
  icon: { type: "preset", value: "coffee" },
  defaultWeight: 1,
  active: true,
  sortOrder: 0,
};

const sampleBusiness: Business = {
  id: "biz-1",
  slug: "cafe-luna",
  name: "Café Luna",
  status: "active",
  branding: {
    logoUrl: null,
    tagline: "",
    primaryColor: "#3B288A",
    accentColor: "#FF7052",
    cardSurfaceStyle: "light",
  },
  settings: {
    timezone: "America/Mexico_City",
    defaultLocale: "es",
    defaultRewardExpiryDays: 30,
    maxStampsPerCustomerPerDay: null,
  },
  stampCatalog: [coffeeStamp],
  levels: [
    {
      id: "lvl-bronze",
      name: "Bronze",
      minCompletedCards: 0,
      icon: { type: "preset", value: "sprout" },
      milestones: [
        {
          id: "m1",
          stampThreshold: 4,
          rewardTitle: "Free Cookie",
          rewardDescription: "Any flavor",
          expirationDaysOverride: 10,
        },
        {
          id: "m2",
          stampThreshold: 8,
          rewardTitle: "Free Coffee",
          rewardDescription: "Regular size",
          expirationDaysOverride: null,
        },
      ],
    },
    {
      id: "lvl-gold",
      name: "Gold",
      minCompletedCards: 2,
      icon: { type: "preset", value: "crown" },
      milestones: [
        {
          id: "m3",
          stampThreshold: 6,
          rewardTitle: "Free Specialty Latte",
          rewardDescription: "Any size",
          expirationDaysOverride: null,
        },
      ],
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

test("unlocks intermediate checkpoint without resetting card", () => {
  const now = new Date("2026-12-23T12:00:00.000Z");
  const result = applyStampsToMember({
    business: sampleBusiness,
    member: {
      uid: "u1",
      completedCardsCount: 0,
      currentLevelId: "lvl-bronze",
      currentCardStamps: 3,
      currentCardSlots: [],
      totalLifetimeStamps: 3,
    },
    stampItem: coffeeStamp,
    stampsToAdd: 2,
    txId: "tx-1",
    now,
  });

  assert.equal(result.nextCardStamps, 5);
  assert.equal(result.nextCompletedCardsCount, 0);
  assert.equal(result.completedCardDelta, 0);
  assert.equal(result.leveledUpTo, null);
  assert.equal(result.unlockedRewards.length, 1);
  assert.equal(result.unlockedRewards[0].rewardTitle, "Free Cookie");
  // Uses 10-day milestone override instead of 30-day default
  assert.equal(result.unlockedRewards[0].expiresAt, "2027-01-02T12:00:00.000Z");
});

test("completes card, levels up permanently, and rolls over excess stamps onto new level card", () => {
  const now = new Date("2026-12-23T12:00:00.000Z");
  const result = applyStampsToMember({
    business: sampleBusiness,
    member: {
      uid: "u1",
      completedCardsCount: 1,
      currentLevelId: "lvl-bronze",
      currentCardStamps: 7,
      currentCardSlots: [],
      totalLifetimeStamps: 15,
    },
    stampItem: coffeeStamp,
    stampsToAdd: 3, // 1 finishes Bronze card #2 -> levels up to Gold -> 2 roll over onto Gold card!
    txId: "tx-2",
    now,
  });

  assert.equal(result.nextCompletedCardsCount, 2);
  assert.equal(result.completedCardDelta, 1);
  assert.equal(result.nextLevelId, "lvl-gold");
  assert.equal(result.leveledUpTo?.name, "Gold");
  assert.equal(result.nextCardStamps, 2);
  assert.equal(result.nextCardSlots.length, 2);
  assert.equal(result.nextTotalLifetimeStamps, 18);
  assert.equal(result.unlockedRewards.length, 1);
  assert.equal(result.unlockedRewards[0].rewardTitle, "Free Coffee");
  assert.equal(result.unlockedRewards[0].levelName, "Bronze");
  // Uses 30-day business default expiry
  assert.equal(result.unlockedRewards[0].expiresAt, "2027-01-22T12:00:00.000Z");
});

test("resolveActiveLevel and getLevelCardSize work for multi-level configs", () => {
  const bronze = resolveActiveLevel(sampleBusiness.levels, 1);
  const gold = resolveActiveLevel(sampleBusiness.levels, 5);
  assert.equal(bronze.id, "lvl-bronze");
  assert.equal(getLevelCardSize(bronze), 8);
  assert.equal(gold.id, "lvl-gold");
  assert.equal(getLevelCardSize(gold), 6);
});

test("extractQrTokenFromInput parses full URLs, relative paths, and raw tokens", () => {
  assert.equal(
    extractQrTokenFromInput("https://lojala.app/scan/abcDEF123456_-xyz"),
    "abcDEF123456_-xyz"
  );
  assert.equal(
    extractQrTokenFromInput("/scan/abcDEF123456_-xyz"),
    "abcDEF123456_-xyz"
  );
  assert.equal(
    extractQrTokenFromInput("abcDEF123456_-xyz"),
    "abcDEF123456_-xyz"
  );
  assert.equal(extractQrTokenFromInput("not valid!!"), null);
});
