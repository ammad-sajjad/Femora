import { Suspense } from "react";
import { listAllUsers, type AppUser } from "@/lib/firebase";
import { Dashboard } from "@/components/dashboard";

export const instant = false;

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted">Loading accounts…</p>}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  let users: AppUser[] = [];
  let error: string | null = null;
  try {
    users = await listAllUsers();
  } catch (e) {
    error = e instanceof Error ? e.message : "Could not load users.";
  }
  return <Dashboard initialUsers={users} initialError={error} />;
}
