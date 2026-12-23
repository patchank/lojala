import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getServerSessionUser } from "@/lib/firebase/session";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [user, params] = await Promise.all([
    getServerSessionUser(),
    searchParams,
  ]);

  if (user) {
    redirect(params.next && params.next.startsWith("/") ? params.next : "/wallet");
  }

  return (
    <div className="py-6">
      <AuthForm mode="login" nextPath={params.next} />
    </div>
  );
}
