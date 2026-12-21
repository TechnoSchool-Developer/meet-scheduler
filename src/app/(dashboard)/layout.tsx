import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        isGoogleConnected: user.isGoogleConnected,
      }}
    >
      {children}
    </AppShell>
  );
}
