import { NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

const MAX_BYTES = 2 * 1024 * 1024; // 2MB

async function requirePlatformAdmin() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) };
  }

  const admin = createAdminClient();
  const { data: pa } = await admin
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!pa) {
    return {
      error: NextResponse.json({ error: "Sem permissão de Super Admin" }, { status: 403 }),
    };
  }

  return { user, admin };
}

function extFromMime(mime: string) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/svg+xml") return "svg";
  return "jpg";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { id } = await context.params;
  const admin = auth.admin!;

  const { data: org, error: orgError } = await admin
    .from("organizations")
    .select("id, logo_url")
    .eq("id", id)
    .maybeSingle();

  if (orgError || !org) {
    return NextResponse.json({ error: "Organização não encontrada" }, { status: 404 });
  }

  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Envie um arquivo de imagem" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Use PNG, JPG, WEBP ou SVG (máx. 2MB)" },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Arquivo maior que 2MB" }, { status: 400 });
  }

  const ext = extFromMime(file.type);
  const storagePath = `${id}/logo.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  // Remove logos anteriores com outras extensões
  const { data: existing } = await admin.storage.from("org-logos").list(id);
  if (existing?.length) {
    await admin.storage
      .from("org-logos")
      .remove(existing.map((f) => `${id}/${f.name}`));
  }

  const { error: uploadError } = await admin.storage
    .from("org-logos")
    .upload(storagePath, buffer, {
      upsert: true,
      contentType: file.type,
      cacheControl: "3600",
    });

  if (uploadError) {
    return NextResponse.json(
      {
        error:
          uploadError.message.includes("Bucket not found")
            ? "Bucket org-logos não existe. Rode a migration de storage."
            : uploadError.message,
      },
      { status: 400 },
    );
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("org-logos").getPublicUrl(storagePath);

  // cache-bust para a sidebar atualizar na hora
  const logoUrl = `${publicUrl}?v=${Date.now()}`;

  const { error: updateError } = await admin
    .from("organizations")
    .update({ logo_url: logoUrl })
    .eq("id", id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, logo_url: logoUrl });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { id } = await context.params;
  const admin = auth.admin!;

  const { data: existing } = await admin.storage.from("org-logos").list(id);
  if (existing?.length) {
    await admin.storage
      .from("org-logos")
      .remove(existing.map((f) => `${id}/${f.name}`));
  }

  const { error } = await admin
    .from("organizations")
    .update({ logo_url: null })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
