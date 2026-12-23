import { redirect } from "next/navigation";
import { AccountSettingsForm } from "@/components/account/AccountSettingsForm";
import { getServerSessionUser } from "@/lib/firebase/session";

export default async function AccountPage() {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login?next=/account");
  }

  return <AccountSettingsForm initialProfile={user} />;
}
