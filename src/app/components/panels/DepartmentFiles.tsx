"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type FileRecord = {
  id: string;
  file_name: string;
  file_size: number;
  uploaded_at: string;
  storage_path: string;
  deleting_at: string | null;
};
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function DepartmentFiles({ departmentId, canUpload, initialFiles }: { departmentId: string; canUpload: boolean; initialFiles: FileRecord[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (new FormData(form).get("file")) as File | null;
    setError(""); setMessage("");
    if (!file || file.size < 1 || file.size > MAX_FILE_SIZE || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a PDF file smaller than 10 MB."); return;
    }
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Sign in again before uploading."); setBusy(false); return; }
    const path = `${user.id}/${departmentId}/${crypto.randomUUID()}.pdf`;
    const safeName = file.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 255) || "document.pdf";
    const { error: storageError } = await supabase.storage.from("department-documents").upload(path, file, { contentType: "application/pdf", upsert: false });
    if (storageError) { setError("Upload failed. Check your connection and try again."); setBusy(false); return; }
    const { error: recordError } = await supabase.from("department_documents").insert({ department_id: departmentId, storage_path: path, file_name: safeName, uploaded_by: user.id, file_size: file.size });
    if (recordError) {
      const { error: cleanupError } = await supabase.storage.from("department-documents").remove([path]);
      setError(cleanupError ? "The file uploaded, but its record could not be saved. Contact an administrator to remove the incomplete file." : "The document could not be saved. Please try again.");
      setBusy(false); return;
    }
    form.reset(); setMessage("PDF uploaded successfully."); setBusy(false); router.refresh();
  }

  async function download(file: FileRecord) {
    setBusy(true); setError("");
    const { data, error } = await createClient().storage.from("department-documents").download(file.storage_path);
    if (error || !data) { setError("Download failed. Check your connection and staff access."); setBusy(false); return; }
    const url = URL.createObjectURL(data);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = file.file_name; anchor.click();
    URL.revokeObjectURL(url); setBusy(false);
  }

  async function rename(event: FormEvent<HTMLFormElement>, file: FileRecord) {
    event.preventDefault();
    const baseName = draftName.trim().replace(/\.pdf$/i, "").replace(/[\\/\u0000-\u001f]/g, "_");
    const nextName = `${baseName}.pdf`;
    if (!baseName || nextName.length > 255) { setError("Use a name between 1 and 251 characters. The .pdf extension is kept automatically."); return; }
    setBusy(true); setError(""); setMessage("");
    const { error: updateError } = await createClient().from("department_documents").update({ file_name: nextName }).eq("id", file.id).is("deleting_at", null);
    if (updateError) { setError("The name could not be saved. Try again."); setBusy(false); return; }
    setEditingId(null); setMessage("Document name updated."); setBusy(false); router.refresh();
  }

  async function remove(file: FileRecord) {
    if (!file.deleting_at && !window.confirm(`Delete “${file.file_name}” from this department? This cannot be undone.`)) return;
    setBusy(true); setError(""); setMessage("");
    const supabase = createClient();
    if (!file.deleting_at) {
      const { data, error: markError } = await supabase.from("department_documents").update({ deleting_at: new Date().toISOString() }).eq("id", file.id).is("deleting_at", null).select("id").maybeSingle();
      if (markError || !data) { setError("The document could not be marked for deletion. Refresh and try again."); setBusy(false); return; }
    }
    const { error: storageError } = await supabase.storage.from("department-documents").remove([file.storage_path]);
    if (storageError && !/not found|404/i.test(storageError.message)) {
      setError("The PDF is marked for deletion, but Storage cleanup did not finish. Use Retry delete to try again."); setBusy(false); router.refresh(); return;
    }
    const { error: recordError } = await supabase.from("department_documents").delete().eq("id", file.id).not("deleting_at", "is", null);
    if (recordError) {
      setError("The PDF file was removed, but its record still needs cleanup. Use Retry delete to finish."); setBusy(false); router.refresh(); return;
    }
    setMessage("Document deleted."); setBusy(false); router.refresh();
  }

  return <section className="mt-8 space-y-5">
    {canUpload && <form onSubmit={upload} className="rounded-2xl border border-secondary/15 bg-white p-5 shadow-sm">
      <label className="block text-sm font-bold text-slate-800">Upload a PDF <span className="font-normal text-slate-500">(up to 10 MB)</span>
        <input name="file" type="file" accept="application/pdf,.pdf" required disabled={busy} className="mt-3 block w-full rounded-xl border border-slate-200 p-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-semibold file:text-white" />
      </label>
      <button disabled={busy} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Working…" : "Upload PDF"}</button>
    </form>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">{message}</p>}
    {!initialFiles.length ? <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-600">No PDFs have been uploaded to this department.</p> : <ul className="space-y-3">{initialFiles.map(file => <li key={file.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-secondary/15 bg-white p-5 shadow-sm"><div className="min-w-0 flex-1">
      {editingId === file.id ? <form onSubmit={event => rename(event, file)} className="flex flex-wrap gap-2"><label className="sr-only" htmlFor={`name-${file.id}`}>New PDF name</label><input id={`name-${file.id}`} value={draftName} onChange={event => setDraftName(event.target.value)} maxLength={251} required disabled={busy} className="min-w-48 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button disabled={busy} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white">Save name</button><button type="button" onClick={() => setEditingId(null)} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">Cancel</button></form> : <a href={`/api/department-documents/${encodeURIComponent(file.id)}/view`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${file.file_name} in a new tab`} className="break-all font-bold text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">{file.file_name}</a>}
      <p className="mt-1 text-xs text-slate-500">{(file.file_size / 1024).toFixed(0)} KB · {new Date(file.uploaded_at).toLocaleDateString()}</p>
      {file.deleting_at && <p className="mt-2 text-xs font-semibold text-amber-800">Deletion needs to be retried. This PDF cannot be opened or downloaded.</p>}
    </div><div className="flex shrink-0 flex-wrap gap-2">{!file.deleting_at && <button onClick={() => download(file)} disabled={busy} className="rounded-xl border border-secondary/20 px-3 py-2 text-sm font-semibold text-primary disabled:opacity-50">Download</button>}{canUpload && <><button onClick={() => { setError(""); setEditingId(file.id); setDraftName(file.file_name); }} disabled={busy || Boolean(file.deleting_at)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Rename</button><button onClick={() => remove(file)} disabled={busy} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">{file.deleting_at ? "Retry delete" : "Delete"}</button></>}</div></li>)}</ul>}
  </section>;
}
