import Link from "next/link";
import Image from "next/image";
import schoolLogo from "@/images/logo.png";
import { createClient } from "@/lib/supabase/server";

export default async function PortalFrame({ children, active, role }: { children: React.ReactNode; active: "account" | "departments"; role?: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user ? await supabase.from("users").select("name, role").eq("id", user.id).single() : { data: null };
  return <div className="min-h-screen bg-[#f8f5f1] font-montserrat text-slate-900">
    <header className="sticky top-0 z-20 flex min-h-20 items-center justify-between border-b border-secondary/15 bg-white px-5 shadow-sm md:px-10">
      <Link href="/" className="flex items-center gap-3"><Image src={schoolLogo} alt="SRIAAWP school logo" className="h-14 w-14 object-contain" priority/><span><strong className="block text-sm font-black sm:text-base">SRIAAWP PORTAL</strong><span className="text-[10px] font-bold tracking-wide text-slate-500">SCHOOL MANAGEMENT SYSTEM</span></span></Link>
      <div className="flex items-center gap-4"><span className="hidden text-right sm:block"><span className="block text-sm font-bold">{profile?.name || user?.email}</span><span className="text-xs capitalize text-slate-500">{profile?.role || "Account"}</span></span><Link href="/account" className="rounded-xl border border-secondary/20 px-3 py-2 text-sm font-semibold text-primary">My account</Link></div>
    </header>
    <div className="flex min-h-[calc(100vh-5rem)]">
      <aside className="hidden w-64 shrink-0 bg-slate-900 p-5 text-white md:block"><p className="mb-4 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Main Subsystems</p><nav className="space-y-2"><Link href="/" className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-300 hover:bg-slate-800">Dashboard Home</Link>{role && ["admin", "teacher"].includes(role) && <Link href="/documents" aria-current={active === "departments" ? "page" : undefined} className={`block rounded-xl px-4 py-3 text-sm font-bold ${active === "departments" ? "bg-primary text-white" : "text-slate-300 hover:bg-slate-800"}`}>Department Documents</Link>}<Link href="/calendar" className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-300 hover:bg-slate-800">School Takwim</Link><Link href="/news" className="block rounded-xl px-4 py-3 text-sm font-bold text-slate-300 hover:bg-slate-800">School Memos</Link></nav></aside>
      <main className="min-w-0 flex-1 p-5 md:p-8 lg:p-10">{children}</main>
    </div>
  </div>;
}
