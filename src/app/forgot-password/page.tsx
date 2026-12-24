import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getServerSessionUser } from "@/lib/firebase/session";

interface ForgotPasswordPageProps {
  searchParams: Promise<{ email?: string }>;
}

export default async function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  const [user, params] = await Promise.all([
    getServerSessionUser(),
    searchParams,
  ]);

  if (user) {
    redirect("/wallet");
  }

  return (
    <div className="py-6">
      <ForgotPasswordForm initialEmail={params.email || ""} />
    </div>
  );
}
