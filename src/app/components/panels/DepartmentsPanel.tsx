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

export default function DepartmentsPanel({ departments, canManage }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<Department | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function openEditor(department: Department | "new") {
    setError("");
    setMessage("");
    setEditing(department);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing === null || busy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    setError("");
    setMessage("");
    if (!name || name.length > 100 || description.length > 1000) {
      setError("Enter a name of 1–100 characters and a description of up to 1,000 characters.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      // RLS checks the actual account role, independently of these UI controls.
      const query = editing === "new"
        ? supabase.from("departments").insert({ name, description })
        : supabase.from("departments").update({ name, description }).eq("id", editing.id);
      const { error } = await query.select("id").single();
      if (error) throw error;
      setMessage(editing === "new" ? "Department created." : "Department updated.");
      setEditing(null);
      router.refresh();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(department: Department) {
    if (busy || !window.confirm(`Delete the department “${department.name}”?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.from("departments").delete().eq("id", department.id).select("id").single();
      if (error) throw error;
      if (editing !== "new" && editing?.id === department.id) setEditing(null);
      setMessage("Department deleted.");
      router.refresh();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 space-y-5" aria-label="School departments">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600">{canManage ? "Create and maintain the school's departments." : "You can view departments. Only admins can make changes."}</p>
        {canManage && <button disabled={busy} onClick={() => openEditor("new")} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Add department</button>}
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">{message}</p>}
      {canManage && editing !== null && (
        <form key={editing === "new" ? "new" : editing.id} onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-bold">{editing === "new" ? "New department" : "Edit department"}</h2>
          <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
            <label className="block text-sm font-medium">Department name
              <input name="name" required maxLength={100} defaultValue={editing === "new" ? "" : editing.name} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium">Description <span className="font-normal text-slate-500">(optional)</span>
              <textarea name="description" maxLength={1000} rows={3} defaultValue={editing === "new" ? "" : editing.description} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="flex gap-3">
              <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">{busy ? "Saving…" : "Save department"}</button>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            </div>
          </fieldset>
        </form>
      )}
      {departments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-600">{canManage ? "No departments yet. Add your first department above." : "No departments have been added yet."}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {departments.map((department) => (
            <li key={department.id} className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="break-words font-bold text-slate-900"><Link href={`/documents/${department.id}`} className="hover:text-primary hover:underline">{department.name}</Link></h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{department.description || "No description."}</p>
              {canManage && <div className="mt-5 flex gap-3">
                <button disabled={busy} onClick={() => openEditor(department)} aria-label={`Edit ${department.name}`} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50">Edit</button>
                <button disabled={busy} onClick={() => remove(department)} aria-label={`Delete ${department.name}`} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 disabled:opacity-50">Delete</button>
              </div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
