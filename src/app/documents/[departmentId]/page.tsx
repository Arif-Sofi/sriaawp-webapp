import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PortalFrame from "../../components/PortalFrame";
import DepartmentFiles from "../../components/panels/DepartmentFiles";

export default async function DepartmentDocumentsPage({ params }: { params: Promise<{ departmentId: string }> }) {
  const { departmentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("users").select("role").eq("id", user.id).single();
  if (!profile || !["admin", "teacher"].includes(profile.role)) redirect("/");

  const [{ data: department, error: departmentError }, { data: files, error: filesError }] = await Promise.all([
    supabase.from("departments").select("id, name, description").eq("id", departmentId).maybeSingle(),
    supabase.from("department_documents").select("id, file_name, file_size, uploaded_at, storage_path, deleting_at").eq("department_id", departmentId).order("uploaded_at", { ascending: false }),
  ]);
  if (departmentError || filesError) return <main className="p-8">Unable to load this department’s documents.</main>;
  if (!department) notFound();

  return <PortalFrame active="departments" role={profile.role}><div className="mx-auto max-w-5xl">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-secondary/10 pb-4">
      <div><h1 className="text-2xl font-black text-slate-800">Department Storage Hub</h1><p className="mt-1 text-xs font-bold text-slate-500">Viewing: Storage / {department.name}</p></div>
      <div className="flex gap-2"><Link href="/documents" className="rounded-xl border border-secondary/15 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-50">Back to folders</Link></div>
    </div>
    {department.description && <p className="mt-5 text-sm text-slate-600">{department.description}</p>}
    <DepartmentFiles departmentId={department.id} canUpload={["admin", "teacher"].includes(profile.role)} initialFiles={files ?? []} />
  </div></PortalFrame>;
}
