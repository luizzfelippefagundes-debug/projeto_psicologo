import { put } from "@vercel/blob";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8000";
const PUBLIC_API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.API_URL ||
  "https://api.noroesteclinic.noroestesistemas.com.br"
).replace(/\/$/, "");

export async function POST(request: NextRequest) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const pacienteId = formData.get("paciente_id") as string | null;

  if (!file || !pacienteId) {
    return NextResponse.json({ error: "Arquivo e paciente_id são obrigatórios" }, { status: 400 });
  }

  if (file.size > 20 * 1024 * 1024) {
    return NextResponse.json({ error: "Arquivo muito grande (máximo 20 MB)" }, { status: 400 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    const backendForm = new FormData();
    backendForm.append("file", file, file.name);
    const upRes = await fetch(`${API_URL}/pacientes/${encodeURIComponent(pacienteId)}/anexos`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: backendForm,
    });
    if (!upRes.ok) {
      const err = await upRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || "Não foi possível salvar o arquivo no servidor." },
        { status: upRes.status }
      );
    }
    const saved = await upRes.json();
    return NextResponse.json({
      url: `${PUBLIC_API_URL}/publico/anexos/${saved.token}`,
      nome: saved.nome,
      tamanho_bytes: saved.tamanho_bytes,
    });
  }

  const meRes = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!meRes.ok) {
    return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });
  }
  const me = await meRes.json();

  const nomeSeguro = file.name.replace(/[^a-zA-Z0-9._\-]/g, "_");
  const pathname = `laudos/${me.id}/${pacienteId}/${Date.now()}-${nomeSeguro}`;

  const blob = await put(pathname, file, { access: "public" });

  return NextResponse.json({ url: blob.url, nome: file.name, tamanho_bytes: file.size });
}
