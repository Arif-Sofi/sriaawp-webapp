import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AccountForm from "./AccountForm";
import PortalFrame from "../components/PortalFrame";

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
    <PortalFrame active="account" role={profile?.role}><section className="mx-auto max-w-2xl rounded-3xl border border-secondary/15 bg-white p-6 shadow-sm md:p-8">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Account settings</p>
        <h1 className="mt-2 text-2xl font-black text-slate-800">My school profile</h1>
        <p className="mt-2 text-sm text-slate-600">Your profile is connected to your school account.</p>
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
      </section></PortalFrame>
  );
}
