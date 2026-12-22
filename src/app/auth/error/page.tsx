import Link from "next/link";

export default function ConfirmationErrorPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-20">
      <h1 className="text-2xl font-bold">We could not finish confirming your account</h1>
      <p className="mt-4 text-slate-600">The link may have expired or been opened in a different browser. Try signing in: your email may already be confirmed. If it is not, use “Resend confirmation email” on the sign-in page.</p>
      <Link href="/login" className="mt-6 inline-block text-primary underline">Return to sign in</Link>
    </main>
  );
}
