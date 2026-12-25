"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import schoolLogo from "@/images/logo.png";
import schoolBg from "@/images/school_bg.png";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const intent = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const supabase = createClient();
      const email = String(values.get("email") ?? "").trim();
      const password = String(values.get("password") ?? "");
      if (intent === "resend") {
        const emailInput = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
        if (!emailInput.reportValidity()) return;
        const { error } = await supabase.auth.resend({
          type: "signup", email,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        setMessage("If this email has an unconfirmed account, a new confirmation link has been requested. Check your inbox and spam folder.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              name: String(values.get("name") ?? "").trim(),
              phone: String(values.get("phone") ?? "").trim(),
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/account");
          router.refresh();
          return;
        }
        setMessage("Check your email for a confirmation link and open it in this browser. If you already have an account, sign in instead.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/account");
        router.refresh();
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f1e2d1] px-5 py-12">
      <Image
        src={schoolBg}
        alt="School Background"
        fill
        className="object-cover pointer-events-none"
        priority
      />

      {/* 2. 50% opacity dark overlay */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] pointer-events-none z-0" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(84,26,26,.08),transparent_55%)]" />
      <section className="relative w-full max-w-md rounded-3xl border border-secondary/15 bg-white p-7 shadow-xl sm:p-9">
        <Image src={schoolLogo} alt="SRIAAWP" className="mx-auto h-20 w-20 object-contain" priority />
        <p className="mt-2 text-center text-[10px] font-black tracking-[.18em] text-primary">SEKOLAH RENDAH ISLAM AL-AMIN</p>
        <h1 className="mt-4 text-center text-2xl font-black text-slate-900">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-2 text-center text-sm text-slate-600">SRIAAWP school portal</p>
        <div className="my-6 grid grid-cols-2 gap-2" aria-label="Account options">
          {(["login", "signup"] as const).map((tab) => (
            <button key={tab} type="button" disabled={busy} aria-pressed={mode === tab}
              onClick={() => { setMode(tab); setError(""); setMessage(""); }}
              className={`rounded-xl px-3 py-2 text-sm font-bold ${mode === tab ? "bg-primary text-white" : "bg-[#f8f3ed] text-slate-700"}`}>
              {tab === "login" ? "Login" : "Create account"}
            </button>
          ))}
        </div>
        <form key={mode} onSubmit={submit} className="space-y-4">
          {mode === "signup" && <>
            <label className="block text-sm font-medium">Full name
              <input name="name" autoComplete="name" required maxLength={120} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-primary" />
            </label>
            <label className="block text-sm font-medium">Phone <span className="font-normal text-slate-500">(optional)</span>
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-primary" />
            </label>
          </>}
          <label className="block text-sm font-medium">Email
            <input name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-primary" />
          </label>
          <label className="block text-sm font-medium">Password
            <input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={mode === "signup" ? 8 : undefined} required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-primary" />
          </label>
          {mode === "signup" && <p className="text-xs text-slate-600">Use at least 8 characters. New accounts start with the student role. School staff manage role changes.</p>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-primary px-4 py-3 font-bold text-white shadow-sm disabled:opacity-50">
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
          <button type="submit" value="resend" formNoValidate disabled={busy} className="w-full text-sm text-slate-600 underline disabled:opacity-50">Resend confirmation email</button>
        </form>
        <Link href="/" className="mt-5 block text-center text-sm text-slate-600 underline">Browse the portal demo</Link>
      </section>
    </main>
  );
}
