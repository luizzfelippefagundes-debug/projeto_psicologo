import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

const API_URL = process.env.API_URL ?? "http://localhost:8000";

export default async function OnboardingPage() {
  const { userId, getToken } = await auth();
  if (!userId) redirect("/entrar");
  const token = await getToken();
  const usuario = await currentUser();
  // e-mail verificado do Clerk (nunca um valor digitado)
  const email = usuario?.primaryEmailAddress?.emailAddress ?? "";
  const nome = [usuario?.firstName, usuario?.lastName].filter(Boolean).join(" ") || email.split("@")[0];

  const res = await fetch(`${API_URL}/auth/onboarding`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, nome }),
    cache: "no-store",
  });
  if (res.status === 403) redirect("/sem-acesso");
  if (!res.ok) throw new Error(`Falha no onboarding: HTTP ${res.status}`);

  const cliente = await clerkClient();
  await cliente.users.updateUserMetadata(userId, { publicMetadata: { papel: "profissional" } });
  redirect("/");
}
