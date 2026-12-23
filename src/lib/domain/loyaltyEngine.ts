import type {
  Business,
  CardSlot,
  IconConfig,
  LoyaltyLevel,
  MemberCard,
  RewardMilestone,
  StampCatalogItem,
  UnlockedReward,
} from "./types";

export const UNDO_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export interface MemberSnapshot {
  completedCardsCount: number;
  currentLevelId: string;
  currentCardStamps: number;
  currentCardSlots: CardSlot[];
  totalLifetimeStamps: number;
  lastStampTxId: string | null;
  dailyStampDateKey: string | null;
  dailyStampCount: number;
}

export interface StampApplicationResult {
  nextCompletedCardsCount: number;
  nextLevelId: string;
  nextLevelName: string;
  nextLevelIcon: IconConfig;
  nextCardStamps: number;
  nextCardSlots: CardSlot[];
  nextTotalLifetimeStamps: number;
  completedCardDelta: number;
  leveledUpTo: { id: string; name: string; icon: IconConfig } | null;
  unlockedRewards: Omit<UnlockedReward, "id">[];
}

export function sortLevelsAscending(levels: LoyaltyLevel[]): LoyaltyLevel[] {
  return [...levels].sort((a, b) => a.minCompletedCards - b.minCompletedCards);
}

export function resolveActiveLevel(
  levels: LoyaltyLevel[],
  completedCardsCount: number
): LoyaltyLevel {
  const sorted = sortLevelsAscending(levels);
  let active = sorted[0];
  for (const level of sorted) {
    if (level.minCompletedCards <= completedCardsCount) {
      active = level;
    } else {
      break;
    }
  }
  return active;
}

export function getLevelCardSize(level: LoyaltyLevel): number {
  if (!level.milestones.length) return 1;
  return Math.max(...level.milestones.map((m) => m.stampThreshold), 1);
}

function computeRewardExpiresAt(
  nowDate: Date,
  milestone: RewardMilestone,
  defaultExpiryDays: number | null
): string | null {
  const days = milestone.expirationDaysOverride ?? defaultExpiryDays;
  if (!days || days <= 0) return null;
  const expires = new Date(nowDate.getTime() + days * 24 * 60 * 60 * 1000);
  return expires.toISOString();
}

/**
 * Pure, deterministic loyalty progression engine:
 * - Evaluates crossed milestones on the customer's active level
 * - Snapshots unlocked rewards (config edit safe)
 * - Completes cards at cardSize, increments completedCardsCount, resets slots
 * - Evaluates permanent level-ups and rolls over excess stamps cleanly
 */
export function applyStampsToMember(params: {
  business: Business;
  member: Pick<
    MemberCard,
    | "uid"
    | "completedCardsCount"
    | "currentLevelId"
    | "currentCardStamps"
    | "currentCardSlots"
    | "totalLifetimeStamps"
  >;
  stampItem: StampCatalogItem;
  stampsToAdd: number;
  txId: string;
  now?: Date;
}): StampApplicationResult {
  const { business, member, stampItem, stampsToAdd, txId } = params;
  const nowDate = params.now ?? new Date();
  const nowIso = nowDate.toISOString();

  let completedCardsCount = member.completedCardsCount;
  let currentCardStamps = member.currentCardStamps;
  let currentCardSlots = [...member.currentCardSlots];
  const initialLevel = resolveActiveLevel(business.levels, completedCardsCount);
  let currentLevel = initialLevel;
  let remaining = Math.max(0, Math.floor(stampsToAdd));
  let completedCardDelta = 0;

  const unlockedRewards: Omit<UnlockedReward, "id">[] = [];

  // Safety guard against malformed configs with 0 cardSize
  let iterations = 0;
  const MAX_ITERATIONS = 50;

  while (remaining > 0 && iterations < MAX_ITERATIONS) {
    iterations += 1;
    currentLevel = resolveActiveLevel(business.levels, completedCardsCount);
    const cardSize = getLevelCardSize(currentLevel);
    const sortedMilestones = [...currentLevel.milestones].sort(
      (a, b) => a.stampThreshold - b.stampThreshold
    );

    const prevStamps = currentCardStamps;
    const targetStamps = prevStamps + remaining;
    const cappedStamps = Math.min(targetStamps, cardSize);

    // Check every milestone crossed in this step
    for (const milestone of sortedMilestones) {
      if (
        milestone.stampThreshold > prevStamps &&
        milestone.stampThreshold <= cappedStamps
      ) {
        unlockedRewards.push({
          uid: member.uid,
          businessId: business.id,
          rewardTitle: milestone.rewardTitle,
          rewardDescription: milestone.rewardDescription,
          levelName: currentLevel.name,
          status: "available",
          unlockedAt: nowIso,
          expiresAt: computeRewardExpiresAt(
            nowDate,
            milestone,
            business.settings.defaultRewardExpiryDays
          ),
          redeemedAt: null,
          redeemedBy: null,
          sourceTxId: txId,
        });
      }
    }

    if (targetStamps >= cardSize) {
      // Card finished! Increment completed cards, clear current card, roll over excess
      const overflow = targetStamps - cardSize;
      completedCardsCount += 1;
      completedCardDelta += 1;
      currentCardStamps = 0;
      currentCardSlots = [];
      currentLevel = resolveActiveLevel(business.levels, completedCardsCount);
      remaining = overflow;
    } else {
      // Partial card fill
      const slotsToAppend: CardSlot[] = Array.from({ length: remaining }, () => ({
        catalogStampId: stampItem.id,
        icon: stampItem.icon,
        stampedAt: nowIso,
        txId,
      }));
      currentCardStamps = targetStamps;
      currentCardSlots = [...currentCardSlots, ...slotsToAppend];
      remaining = 0;
    }
  }

  const finalLevel = resolveActiveLevel(business.levels, completedCardsCount);
  const leveledUpTo =
    finalLevel.minCompletedCards > initialLevel.minCompletedCards
      ? {
          id: finalLevel.id,
          name: finalLevel.name,
          icon: finalLevel.icon,
        }
      : null;

  return {
    nextCompletedCardsCount: completedCardsCount,
    nextLevelId: finalLevel.id,
    nextLevelName: finalLevel.name,
    nextLevelIcon: finalLevel.icon,
    nextCardStamps: currentCardStamps,
    nextCardSlots: currentCardSlots,
    nextTotalLifetimeStamps: member.totalLifetimeStamps + stampsToAdd,
    completedCardDelta,
    leveledUpTo,
    unlockedRewards,
  };
}

/**
 * Returns the YYYY-MM-DD calendar date key for a timestamp in a given IANA timezone.
 * Used to evaluate per-business daily stamp caps accurately in the shop's local day.
 */
export function getLocalDateKey(date: Date, timezone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(date); // e.g. "2026-12-23"
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function isRewardCurrentlyAvailable(
  reward: Pick<UnlockedReward, "status" | "expiresAt">,
  nowIso: string = new Date().toISOString()
): boolean {
  if (reward.status !== "available") return false;
  if (reward.expiresAt && reward.expiresAt <= nowIso) return false;
  return true;
}

/**
 * Extracts a customer qrToken from either a full lojala /scan/<token> URL or a bare token string.
 */
export function extractQrTokenFromInput(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const match = url.pathname.match(/\/scan\/([^/?#]+)/);
    if (match?.[1]) {
      return decodeURIComponent(match[1]);
    }
  } catch {
    // Not a full URL; check relative path or raw token
  }

  const relativeMatch = trimmed.match(/\/scan\/([^/?#]+)/);
  if (relativeMatch?.[1]) {
    return decodeURIComponent(relativeMatch[1]);
  }

  // Raw base64url token fallback
  if (/^[A-Za-z0-9_-]{12,64}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}
