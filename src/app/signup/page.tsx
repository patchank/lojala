import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getServerSessionUser } from "@/lib/firebase/session";

interface SignupPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const [user, params] = await Promise.all([
    getServerSessionUser(),
    searchParams,
  ]);

  if (user) {
    redirect(params.next && params.next.startsWith("/") ? params.next : "/wallet");
  }

  return (
    <div className="py-6">
      <AuthForm mode="signup" nextPath={params.next} />
    </div>
  );
}
