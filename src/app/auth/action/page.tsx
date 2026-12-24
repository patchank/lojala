import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

interface AuthActionPageProps {
  searchParams: Promise<{ mode?: string; oobCode?: string }>;
}

export default async function AuthActionPage({
  searchParams,
}: AuthActionPageProps) {
  const params = await searchParams;

  return (
    <div className="py-6">
      <ResetPasswordForm mode={params.mode} oobCode={params.oobCode} />
    </div>
  );
}
