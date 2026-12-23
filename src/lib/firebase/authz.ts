import type { Business, StaffRole, UserProfile } from "@/lib/domain/types";
import { getAdminDb, isFirebaseAdminConfigured } from "./admin";
import { getServerSessionUser } from "./session";

export interface StaffMembershipRecord {
  uid: string;
  businessId: string;
  role: StaffRole;
  status: "active" | "revoked";
  displayName: string;
  email: string;
  addedAt: string;
  addedBy: string;
}

export interface StaffBusinessSummary {
  business: Business;
  role: StaffRole;
}

export async function getStaffRecord(
  businessId: string,
  uid: string
): Promise<StaffMembershipRecord | null> {
  if (!isFirebaseAdminConfigured()) return null;
  const db = getAdminDb();
  const snap = await db
    .collection("businesses")
    .doc(businessId)
    .collection("staff")
    .doc(uid)
    .get();
  if (!snap.exists) return null;
  const data = snap.data() as StaffMembershipRecord;
  return data.status === "active" ? { ...data, uid } : null;
}

export async function requireSessionUser(): Promise<UserProfile | null> {
  return getServerSessionUser();
}

export async function requirePlatformAdmin(): Promise<UserProfile | null> {
  const user = await getServerSessionUser();
  if (!user || !user.isPlatformAdmin) return null;
  return user;
}

export async function requireBusinessStaff(
  businessId: string
): Promise<{ user: UserProfile; role: StaffRole } | null> {
  const user = await getServerSessionUser();
  if (!user) return null;

  const staff = await getStaffRecord(businessId, user.uid);
  if (!staff) return null;

  return { user, role: staff.role };
}

export async function requireBusinessOwner(
  businessId: string
): Promise<{ user: UserProfile; role: "owner" } | null> {
  const access = await requireBusinessStaff(businessId);
  if (!access || access.role !== "owner") return null;
  return { user: access.user, role: "owner" };
}

export async function listUserStaffBusinesses(
  user: UserProfile
): Promise<StaffBusinessSummary[]> {
  if (!isFirebaseAdminConfigured() || user.staffBusinessIds.length === 0) {
    return [];
  }

  const db = getAdminDb();
  const results = await Promise.all(
    user.staffBusinessIds.map(async (businessId) => {
      const [bizSnap, staffSnap] = await Promise.all([
        db.collection("businesses").doc(businessId).get(),
        db
          .collection("businesses")
          .doc(businessId)
          .collection("staff")
          .doc(user.uid)
          .get(),
      ]);

      if (!bizSnap.exists || !staffSnap.exists) return null;
      const staffData = staffSnap.data() as StaffMembershipRecord;
      if (staffData.status !== "active") return null;

      return {
        business: bizSnap.data() as Business,
        role: staffData.role,
      } satisfies StaffBusinessSummary;
    })
  );

  return results.filter(
    (entry): entry is StaffBusinessSummary => entry !== null
  );
}
