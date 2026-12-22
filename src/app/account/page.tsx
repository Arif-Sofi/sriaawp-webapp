import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AccountForm from "./AccountForm";

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, name, phone, role")
    .eq("id", user.id)
    .single();

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12">
      <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold text-primary">SRIAAWP Portal</p>
        <h1 className="mt-2 text-2xl font-bold">My school profile</h1>
        <p className="mt-2 text-sm text-slate-600">You are signed in as {user.email}.</p>
        {error || !profile ? (
          <div role="alert" className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
            Your sign-in worked, but your school profile could not be loaded. Ask your administrator to check the profile setup, then refresh this page.
          </div>
        ) : <AccountForm profile={profile} />}
        <form action={async () => {
          "use server";
          const client = await createClient();
          const { error } = await client.auth.signOut({ scope: "local" });
          if (error) throw new Error("Sign-out failed. Please try again.");
          redirect("/login");
        }}>
          <button className="mt-6 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Sign out</button>
        </form>
        <Link href="/documents" className="mt-6 block text-sm font-semibold text-primary underline">Open Departments</Link>
        <Link href="/" className="mt-4 block text-sm text-slate-500 underline">Browse the portal demo</Link>
      </section>
    </main>
  );
}
