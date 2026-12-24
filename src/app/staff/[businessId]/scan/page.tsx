import { redirect } from "next/navigation";
import { CounterScannerWorkspace } from "@/components/staff/CounterScannerWorkspace";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

interface StaffScanPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function StaffScanPage({ params }: StaffScanPageProps) {
  const { businessId } = await params;
  const staff = await requireBusinessStaff(businessId);
  if (!staff) {
    redirect("/staff");
  }

  const db = getAdminDb();
  const bizSnap = await db.collection("businesses").doc(businessId).get();
  if (!bizSnap.exists) {
    redirect("/staff");
  }

  const business = bizSnap.data() as Business;
  const activeStamps = business.stampCatalog.filter((s) => s.active);

  return (
    <CounterScannerWorkspace
      businessId={business.id}
      businessName={business.name}
      businessSlug={business.slug}
      activeStamps={activeStamps}
    />
  );
}
