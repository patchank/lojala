import { redirect } from "next/navigation";
import { BusinessQrPoster } from "@/components/staff/BusinessQrPoster";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireBusinessStaff } from "@/lib/firebase/authz";

interface StaffBusinessQrPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function StaffBusinessQrPage({
  params,
}: StaffBusinessQrPageProps) {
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

  return (
    <BusinessQrPoster
      businessId={business.id}
      businessName={business.name}
      businessSlug={business.slug}
      tagline={business.branding.tagline}
      logoUrl={business.branding.logoUrl}
      primaryColor={business.branding.primaryColor}
    />
  );
}
