import type { AppLocale } from "@/i18n/config";

export type StaffRole = "owner" | "employee";
export type BusinessStatus = "active" | "suspended";
export type CardSurfaceStyle = "light" | "dark" | "tinted" | "gradient";
export type IconSourceType = "preset" | "custom";
export type RewardStatus = "available" | "redeemed" | "revoked";
export type TransactionType = "stamp" | "undo" | "adjust" | "redeem";
export type InviteStatus = "pending" | "accepted" | "revoked";

export interface IconConfig {
  type: IconSourceType;
  /** Preset icon key (e.g. "coffee", "crown") or Vercel Blob HTTPS URL */
  value: string;
}

export interface LiveLoyaltyEvent {
  eventId: string;
  type: TransactionType;
  businessId: string;
  businessSlug: string;
  businessName: string;
  businessLogoUrl?: string | null;
  primaryColor?: string;
  accentColor?: string;
  stampsDelta: number;
  unlockedCount: number;
  completedCardDelta: number;
  leveledUpToName: string | null;
  redeemedRewardId?: string | null;
  redeemedRewardTitle: string | null;
  at: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  qrToken: string;
  preferredLocale: AppLocale;
  isPlatformAdmin: boolean;
  staffBusinessIds: string[];
  needsNameSetup: boolean;
  lastLoyaltyEvent?: LiveLoyaltyEvent | null;
  createdAt: string;
  updatedAt: string;
}

export interface BrandKit {
  logoUrl: string | null;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  cardSurfaceStyle: CardSurfaceStyle;
}

export interface BusinessSettings {
  timezone: string;
  defaultLocale: AppLocale;
  defaultRewardExpiryDays: number | null;
  maxStampsPerCustomerPerDay: number | null;
}

export interface StampCatalogItem {
  id: string;
  name: string;
  icon: IconConfig;
  defaultWeight: number;
  active: boolean;
  sortOrder: number;
}

export interface RewardMilestone {
  id: string;
  stampThreshold: number;
  rewardTitle: string;
  rewardDescription: string;
  expirationDaysOverride: number | null;
}

export interface LoyaltyLevel {
  id: string;
  name: string;
  minCompletedCards: number;
  icon: IconConfig;
  milestones: RewardMilestone[];
}

export interface Business {
  id: string;
  slug: string;
  name: string;
  status: BusinessStatus;
  branding: BrandKit;
  settings: BusinessSettings;
  stampCatalog: StampCatalogItem[];
  levels: LoyaltyLevel[];
  createdAt: string;
  updatedAt: string;
}

export interface CardSlot {
  catalogStampId: string;
  icon: IconConfig;
  stampedAt: string;
  txId: string;
}

export interface MemberCard {
  uid: string;
  businessId: string;
  displayName: string;
  completedCardsCount: number;
  currentLevelId: string;
  currentCardStamps: number;
  currentCardSlots: CardSlot[];
  totalLifetimeStamps: number;
  lastStampTxId?: string | null;
  dailyStampDateKey?: string | null;
  dailyStampCount?: number;
  lastVisitAt: string;
  createdAt: string;
}

export interface AuditTransaction {
  id: string;
  businessId: string;
  type: TransactionType;
  uid: string;
  customerDisplayName: string;
  actorUid: string;
  actorDisplayName: string;
  catalogStampId?: string | null;
  catalogStampName?: string | null;
  weight?: number;
  quantity?: number;
  totalStamps: number;
  unlockedRewardIds?: string[];
  redeemedRewardId?: string | null;
  redeemedRewardTitle?: string | null;
  completedCardDelta?: number;
  localDateKey?: string;
  createdAt: string;
  undoExpiresAt?: string | null;
  undoneAt?: string | null;
  undoneBy?: string | null;
  targetTxId?: string | null;
  reason?: string | null;
}

export interface UnlockedReward {
  id: string;
  uid: string;
  businessId: string;
  rewardTitle: string;
  rewardDescription: string;
  levelName: string;
  status: RewardStatus;
  unlockedAt: string;
  expiresAt: string | null;
  redeemedAt: string | null;
  redeemedBy: string | null;
  sourceTxId: string;
}

export interface WalletMembershipSummary {
  businessId: string;
  businessSlug: string;
  businessName: string;
  businessLogoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  cardSurfaceStyle: CardSurfaceStyle;
  levelName: string;
  levelIcon: IconConfig;
  currentCardStamps: number;
  cardSize: number;
  completedCardsCount: number;
  availableRewardsCount: number;
  lastVisitAt: string;
}
