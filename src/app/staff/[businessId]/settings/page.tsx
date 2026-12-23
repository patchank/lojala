import { redirect } from "next/navigation";
import { OwnerSettingsStudio } from "@/components/staff/OwnerSettingsStudio";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  requireBusinessOwner,
  type StaffMembershipRecord,
} from "@/lib/firebase/authz";
import { listPendingInvitesForBusiness } from "@/lib/firebase/invites";

interface OwnerSettingsPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function OwnerSettingsPage({
  params,
}: OwnerSettingsPageProps) {
  const { businessId } = await params;
  const owner = await requireBusinessOwner(businessId);

  if (!owner) {
    redirect("/staff");
  }

  const db = getAdminDb();
  const [bizSnap, staffSnap, pendingInvites] = await Promise.all([
    db.collection("businesses").doc(businessId).get(),
    db
      .collection("businesses")
      .doc(businessId)
      .collection("staff")
      .where("status", "==", "active")
      .get(),
    listPendingInvitesForBusiness(businessId),
  ]);

  if (!bizSnap.exists) {
    redirect("/staff");
  }

  const business = bizSnap.data() as Business;
  const staff = staffSnap.docs
    .map((doc) => ({ ...(doc.data() as StaffMembershipRecord), uid: doc.id }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
      return a.addedAt < b.addedAt ? -1 : 1;
    });

  return (
    <OwnerSettingsStudio
      initialBusiness={business}
      currentUid={owner.user.uid}
      initialStaff={staff}
      initialPendingInvites={pendingInvites}
    />
  );
}
