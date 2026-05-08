import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { createAuthOptions } from "@/lib/shared-auth";
import OttApp from "@/components/OttApp";

export default async function Home() {
  const session = await getServerSession(createAuthOptions());

  if (!session) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen">
      <OttApp nickname={session.user?.name || ""} />
    </main>
  );
}
