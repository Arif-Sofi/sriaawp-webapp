import { createClient } from "@/lib/supabase/server";

function safeFileName(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}

export async function GET(_request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  const { documentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { data: profile } = await supabase.from("users").select("role").eq("id", user.id).maybeSingle();
  if (!profile || !["admin", "teacher"].includes(profile.role)) return new Response("Forbidden", { status: 403 });

  const { data: record, error: recordError } = await supabase
    .from("department_documents")
    .select("storage_path, file_name, deleting_at")
    .eq("id", documentId)
    .maybeSingle();
  if (recordError || !record || record.deleting_at) return new Response("Document not found", { status: 404 });

  const { data: file, error: fileError } = await supabase.storage
    .from("department-documents")
    .download(record.storage_path, { cacheNonce: crypto.randomUUID() }, { cache: "no-store" });
  if (fileError || !file) return new Response("Unable to open document", { status: 404 });

  return new Response(file.stream(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="document.pdf"; filename*=UTF-8''${safeFileName(record.file_name)}`,
      "Content-Length": String(file.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
