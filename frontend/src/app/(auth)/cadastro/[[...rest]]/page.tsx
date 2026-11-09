import { SignUp } from "@clerk/nextjs";

export default function CadastroPage() {
  return <SignUp path="/cadastro" routing="path" signInUrl="/entrar" fallbackRedirectUrl="/onboarding" />;
}
