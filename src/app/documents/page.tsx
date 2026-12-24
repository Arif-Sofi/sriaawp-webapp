import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DepartmentsPanel from "../components/panels/DepartmentsPanel";
import PortalFrame from "../components/PortalFrame";

export default async function DocumentsPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const [profileResult, departmentsResult] = await Promise.all([
    supabase.from("users").select("role").eq("id", user.id).single(),
    supabase.from("departments").select("id, name, description").order("name"),
  ]);
  const canManage = !profileResult.error && profileResult.data?.role === "admin";

  return (
    <PortalFrame active="departments"><div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">School resources</p>
        <h1 className="mt-2 text-3xl font-black text-slate-800">Department Storage Hub</h1>
        <p className="mt-2 text-sm text-slate-600">Browse school departments and their resources.</p>
        <p className="mt-2 text-sm text-slate-600">Signed in as {user.email}</p>
        <p className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-900">Departments are now saved to your school database. Document uploads will be available in a later step.</p>
        {profileResult.error || departmentsResult.error ? (
          <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Departments could not be loaded. Check your connection and ask your administrator to verify that the department database setup is complete, then refresh.</p>
        ) : <DepartmentsPanel departments={departmentsResult.data ?? []} canManage={canManage} />}
      </div></PortalFrame>
  );
}
