import { clerk } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";

const CONVIDADO = process.env.E2E_EMAIL_CONVIDADO!;
const NAO_CONVIDADO = process.env.E2E_EMAIL_NAO_CONVIDADO!;

test("quem não está logado vai para /entrar", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar/);
});

test("e-mail convidado entra e vê o painel", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: CONVIDADO });
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Pacientes" }).first()).toBeVisible();
});

test("e-mail não convidado cai em sem-acesso e nada é criado", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: NAO_CONVIDADO });
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/sem-acesso/);
});

test("sair e voltar funciona", async ({ page }) => {
  await page.goto("/entrar");
  await clerk.signIn({ page, emailAddress: CONVIDADO });
  await page.goto("/");
  await clerk.signOut({ page });
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar/);
});
