import { redirect } from "next/navigation";
import type { AdminBusinessItem } from "@/app/api/admin/businesses/route";
import { AdminConsole } from "@/components/admin/AdminConsole";
import type { Business } from "@/lib/domain/types";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { listPendingInvitesForBusiness } from "@/lib/firebase/invites";
import { getServerSessionUser } from "@/lib/firebase/session";

export default async function AdminPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (!user.isPlatformAdmin) {
    redirect("/wallet");
  }

  let initialItems: AdminBusinessItem[] = [];
  if (isFirebaseAdminConfigured()) {
    try {
      const db = getAdminDb();
      const snap = await db
        .collection("businesses")
        .orderBy("createdAt", "desc")
        .limit(100)
        .get();

      initialItems = await Promise.all(
        snap.docs.map(async (doc) => {
          const business = doc.data() as Business;
          const pendingOwnerInvites = await listPendingInvitesForBusiness(
            business.id,
            "owner"
          );
          return { business, pendingOwnerInvites };
        })
      );
    } catch {
      initialItems = [];
    }
  }

  return <AdminConsole initialItems={initialItems} />;
}
