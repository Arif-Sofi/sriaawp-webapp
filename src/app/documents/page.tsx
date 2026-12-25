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
  if (profileResult.error || !["admin", "teacher"].includes(profileResult.data?.role ?? "")) redirect("/");

  return (
    <PortalFrame active="departments" role={profileResult.data.role}>
      <div className="mx-auto max-w-5xl">
        <div className="border-b border-secondary/10 pb-4">
          <h1 className="text-2xl font-black text-slate-800">Department Storage Hub</h1>
          <p className="mt-1 text-xs font-bold text-slate-500">Root Storage Folders</p>
        </div>
        {profileResult.error || departmentsResult.error ? (
          <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Departments could not be loaded. Check your connection and ask your administrator to verify that the department database setup is complete, then refresh.</p>
        ) : <DepartmentsPanel departments={departmentsResult.data ?? []} canManage={profileResult.data.role === "admin"} />}
      </div>
    </PortalFrame>
  );
}
