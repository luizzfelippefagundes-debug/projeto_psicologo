import { SignIn } from "@clerk/nextjs";

export default function EntrarPage() {
  return <SignIn path="/entrar" routing="path" signUpUrl="/cadastro" fallbackRedirectUrl="/onboarding" />;
}
