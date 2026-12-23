import crypto from "crypto";
import type { InviteStatus, StaffRole } from "@/lib/domain/types";
import { getAdminDb } from "./admin";

export const INVITE_TTL_HOURS = 72;

export interface StaffInviteRecord {
  token: string;
  businessId: string;
  businessName: string;
  role: StaffRole;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  status: InviteStatus;
  usedBy: string | null;
  usedAt: string | null;
}

export async function createStaffInvite(params: {
  businessId: string;
  businessName: string;
  role: StaffRole;
  createdBy: string;
}): Promise<StaffInviteRecord> {
  const db = getAdminDb();
  const token = crypto.randomBytes(20).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + INVITE_TTL_HOURS * 60 * 60 * 1000);

  const record: StaffInviteRecord = {
    token,
    businessId: params.businessId,
    businessName: params.businessName,
    role: params.role,
    createdBy: params.createdBy,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    status: "pending",
    usedBy: null,
    usedAt: null,
  };

  await db.collection("invites").doc(token).set(record);
  return record;
}

export async function listPendingInvitesForBusiness(
  businessId: string,
  roleFilter?: StaffRole
): Promise<StaffInviteRecord[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("invites")
    .where("businessId", "==", businessId)
    .where("status", "==", "pending")
    .get();

  const nowIso = new Date().toISOString();
  return snap.docs
    .map((doc) => doc.data() as StaffInviteRecord)
    .filter((inv) => inv.expiresAt > nowIso)
    .filter((inv) => (!roleFilter ? true : inv.role === roleFilter))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function revokeInvite(
  token: string,
  expectedBusinessId?: string
): Promise<boolean> {
  const db = getAdminDb();
  const ref = db.collection("invites").doc(token);
  const snap = await ref.get();
  if (!snap.exists) return false;
  const data = snap.data() as StaffInviteRecord;
  if (expectedBusinessId && data.businessId !== expectedBusinessId) {
    return false;
  }
  if (data.status !== "pending") return false;
  await ref.update({ status: "revoked" });
  return true;
}
