"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Profile = { id: string; name: string; phone: string; role: string };

export default function AccountForm({ profile }: { profile: Profile }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    setMessage("");
    setError("");
    if (!name) { setError("Please enter your name."); return; }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("users")
        .update({ name, phone: String(values.get("phone") ?? "").trim() })
        .eq("id", profile.id).select("id").single();
      if (error) throw error;
      setMessage("Your profile has been saved.");
    } catch {
      setError("Your profile could not be saved. Check your connection and that you are still signed in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-6 space-y-4">
      <p className="text-sm text-slate-600">School role: <strong className="capitalize text-slate-900">{profile.role}</strong></p>
      <label className="block text-sm font-medium">Full name
        <input name="name" autoComplete="name" defaultValue={profile.name} required maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium">Phone
        <input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} maxLength={30} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      {message && <p role="status" className="text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save profile"}</button>
    </form>
  );
}
