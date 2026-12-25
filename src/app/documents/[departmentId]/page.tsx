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
    <Link href="/documents" className="text-sm font-semibold text-primary underline">← All departments</Link>
    <p className="mt-6 text-xs font-bold uppercase tracking-wide text-primary">Department Documents</p>
    <h1 className="mt-2 text-3xl font-black text-slate-800">{department.name}</h1>
    {department.description && <p className="mt-2 text-sm text-slate-600">{department.description}</p>}
    <DepartmentFiles departmentId={department.id} canUpload={["admin", "teacher"].includes(profile.role)} initialFiles={files ?? []} />
  </div></PortalFrame>;
}
