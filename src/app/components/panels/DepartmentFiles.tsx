"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = uploadFile;
    setError(""); setMessage("");
    if (!file || file.size < 1 || file.size > MAX_FILE_SIZE || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a PDF file smaller than 10 MB."); return;
    }
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Sign in again before uploading."); setBusy(false); return; }
    const path = `${user.id}/${departmentId}/${crypto.randomUUID()}.pdf`;
    const baseName = uploadName.trim().replace(/\.pdf$/i, "").replace(/[\\/\u0000-\u001f]/g, "_");
    const safeName = `${baseName}.pdf`;
    if (!baseName || safeName.length > 255) { setError("Enter a name between 1 and 251 characters."); setBusy(false); return; }
    const { error: storageError } = await supabase.storage.from("department-documents").upload(path, file, { contentType: "application/pdf", cacheControl: "0", upsert: false });
    if (storageError) { setError("Upload failed. Check your connection and try again."); setBusy(false); return; }
    const { error: recordError } = await supabase.from("department_documents").insert({ department_id: departmentId, storage_path: path, file_name: safeName, uploaded_by: user.id, file_size: file.size });
    if (recordError) {
      const { error: cleanupError } = await supabase.storage.from("department-documents").remove([path]);
      setError(cleanupError ? "The file uploaded, but its record could not be saved. Contact an administrator to remove the incomplete file." : "The document could not be saved. Please try again.");
      setBusy(false); return;
    }
    setUploadFile(null); setUploadName(""); setShowUpload(false); setMessage("PDF uploaded successfully."); setBusy(false); router.refresh();
  }

  async function download(file: FileRecord) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/department-documents/${file.id}/view`, { cache: "no-store" });
      if (response.status === 404) {
        setError("This PDF is no longer available for download.");
        router.refresh();
        return;
      }
      if (!response.ok) throw new Error("Download failed");

      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.file_name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Download failed. Check your connection and staff access.");
    } finally {
      setBusy(false);
    }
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
    const { data: deletedRows, error: recordError } = await supabase.from("department_documents").delete().eq("id", file.id).not("deleting_at", "is", null).select("id");
    if (recordError || !deletedRows?.length) {
      setError("The PDF file was removed, but its record still needs cleanup. Use Retry delete to finish."); setBusy(false); router.refresh(); return;
    }
    setMessage("Document deleted."); setBusy(false); router.refresh();
  }

  return <section className="mt-6 space-y-5">
    <div className="flex items-center justify-between gap-3">
      <Link href="/documents" className="rounded-xl border border-secondary/15 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-50">Back to folders</Link>
      {canUpload && <button onClick={() => { setError(""); setMessage(""); setUploadFile(null); setUploadName(""); setShowUpload(true); }} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow hover:bg-primary/95">↑ Upload Document</button>}
    </div>
    {showUpload && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowUpload(false); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="upload-title" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <h2 id="upload-title" className="text-lg font-black text-slate-800">Upload PDF Document</h2>
        <form onSubmit={upload} className="mt-5 space-y-4">
          <label className="block text-sm font-bold">Choose a PDF 
            <span className="font-normal text-slate-500">(up to 10 MB)</span>
            <input type="file" accept="application/pdf,.pdf" required disabled={busy} onChange={event => { const file = event.target.files?.[0] ?? null; setUploadFile(file); setUploadName(file?.name.replace(/\.pdf$/i, "") ?? ""); }} className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm" />
          </label>
          <label className="block text-sm font-bold">Document name
            <input value={uploadName} onChange={event => setUploadName(event.target.value)} maxLength={251} required disabled={busy} className="mt-2 block w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
          </label>{error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => setShowUpload(false)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button>
            <button disabled={busy || !uploadFile} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Uploading…" : "Upload PDF"}</button>
          </div>
        </form>
      </div>
    </div>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-green-50 p-4 text-sm text-green-800">{message}</p>}
    {!initialFiles.length ? <p className="rounded-3xl border border-secondary/15 bg-white py-16 text-center text-xs text-slate-400 shadow-sm">No documents uploaded. Click ‘Upload Document’ to add.</p> : 
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl border border-secondary/15 bg-white shadow-sm">{initialFiles.map(file => 
        <li key={file.id} className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-slate-50/50">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200/30 bg-red-50">
              <svg aria-hidden="true" className="h-6 w-6 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </span>
            </div>
            <div className="min-w-0 flex-1">
              {editingId === file.id ? 
              <form onSubmit={event => rename(event, file)} className="flex flex-wrap gap-2">
                <label className="sr-only" htmlFor={`name-${file.id}`}>New PDF name</label>
                <input id={`name-${file.id}`} value={draftName} onChange={event => setDraftName(event.target.value)} maxLength={251} required disabled={busy} className="min-w-48 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button disabled={busy} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white">Save name</button>
                <button type="button" onClick={() => setEditingId(null)} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">Cancel</button>
              </form> : <a href={`/api/department-documents/${encodeURIComponent(file.id)}/view`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${file.file_name} in a new tab`} className="break-all font-bold text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">{file.file_name}</a>}
              <p className="mt-1 text-xs text-slate-500">{(file.file_size / 1024).toFixed(0)} KB · {new Date(file.uploaded_at).toLocaleDateString()}</p>
              {file.deleting_at && <p className="mt-2 text-xs font-semibold text-amber-800">Deletion needs to be retried. This PDF cannot be opened or downloaded.</p>}
            </div>
          <div className="flex shrink-0 flex-wrap gap-2">{!file.deleting_at && 
            <button onClick={() => download(file)} disabled={busy} className="rounded-xl border border-secondary/20 px-3 py-2 text-sm font-semibold text-primary disabled:opacity-50">Download</button>}
            {canUpload && <><button onClick={() => { setError(""); setEditingId(file.id); setDraftName(file.file_name); }} disabled={busy || Boolean(file.deleting_at)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Rename</button>
            <button onClick={() => remove(file)} disabled={busy} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">{file.deleting_at ? "Retry delete" : "Delete"}</button>
            </>}
          </div>
        </li>)}
      </ul>}
  </section>;
}
