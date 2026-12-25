"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Department = { id: string; name: string; description: string };
type Props = { departments: Department[]; canManage: boolean };

function errorMessage(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
  if (code === "23505") return "A department with that name already exists. Choose a different name.";
  if (code === "23503") return "This department has uploaded documents and cannot be deleted.";
  if (code === "42501") return "You do not have permission to make this change. Only admins can manage departments.";
  if (code === "PGRST116") return "No department was changed. It may have been removed, or your access has changed. Refresh and try again.";
  return "The change could not be saved. Check your connection and sign-in, then try again.";
}

function FolderIcon() {
  return <svg aria-hidden="true" className="h-8 w-8 text-amber-500" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" /></svg>;
}

export default function DepartmentsPanel({ departments, canManage }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<Department | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function openEditor(department: Department | "new") { setError(""); setMessage(""); setEditing(department); }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing === null || busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    setError(""); setMessage("");
    if (!name || name.length > 100 || description.length > 1000) { setError("Enter a name of 1–100 characters and a description of up to 1,000 characters."); return; }
    setBusy(true);
    try {
      const supabase = createClient();
      const query = editing === "new" ? supabase.from("departments").insert({ name, description }) : supabase.from("departments").update({ name, description }).eq("id", editing.id);
      const { error } = await query.select("id").single();
      if (error) throw error;
      setMessage(editing === "new" ? "Department created." : "Department updated."); setEditing(null); router.refresh();
    } catch (error) { setError(errorMessage(error)); } finally { setBusy(false); }
  }

  async function remove(department: Department) {
    if (busy || !window.confirm(`Delete the department “${department.name}”?`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { error } = await createClient().from("departments").delete().eq("id", department.id).select("id").single();
      if (error) throw error;
      if (editing !== "new" && editing?.id === department.id) setEditing(null);
      setMessage("Department deleted."); router.refresh();
    } catch (error) { setError(errorMessage(error)); } finally { setBusy(false); }
  }

  return <section className="mt-8 space-y-5" aria-label="School departments">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-sm text-slate-600">{canManage ? "Create and maintain the school's departments." : "You can view departments. Only admins can make changes."}</p>
      {canManage && <button disabled={busy} onClick={() => openEditor("new")} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow transition-colors hover:bg-primary/95 disabled:opacity-50">＋ Add Department Folder</button>}
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">{message}</p>}
    {canManage && editing !== null && <form key={editing === "new" ? "new" : editing.id} onSubmit={save} className="space-y-4 rounded-2xl border border-secondary/15 bg-white p-6 shadow-sm"><h2 className="font-bold">{editing === "new" ? "Create Department Folder" : "Edit Department Folder"}</h2><fieldset disabled={busy} className="space-y-4 disabled:opacity-60"><label className="block text-sm font-medium">Department name<input name="name" required maxLength={100} defaultValue={editing === "new" ? "" : editing.name} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="block text-sm font-medium">Description <span className="font-normal text-slate-500">(optional)</span><textarea name="description" maxLength={1000} rows={3} defaultValue={editing === "new" ? "" : editing.description} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><div className="flex gap-3"><button className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">Save department</button><button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Cancel</button></div></fieldset></form>}
    {!departments.length ? <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-600">{canManage ? "No departments yet. Add your first department above." : "No departments have been added yet."}</p> : <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">{departments.map(department => <li key={department.id} className="group flex items-center justify-between gap-4 rounded-3xl border border-secondary/15 bg-white p-6 transition-all hover:border-primary hover:shadow-md"><Link href={`/documents/${department.id}`} className="flex min-w-0 flex-1 items-center gap-5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-200/50 bg-amber-50 transition-transform group-hover:scale-105"><FolderIcon /></span><span className="min-w-0"><span className="block break-words text-sm font-bold text-slate-800">{department.name}</span><span className="mt-0.5 block break-words text-[11px] leading-snug text-slate-500">{department.description || "No description."}</span></span></Link>{canManage && <div className="flex shrink-0 flex-col gap-1"><button disabled={busy} onClick={() => openEditor(department)} aria-label={`Edit ${department.name}`} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-800 disabled:opacity-50">Edit</button><button disabled={busy} onClick={() => remove(department)} aria-label={`Delete ${department.name}`} title="Delete Department Folder" className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">Delete</button></div>}</li>)}</ul>}
  </section>;
}
