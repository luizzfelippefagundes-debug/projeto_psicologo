import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// Só usada no nome/logo do sidebar (texto grande) — em tamanho pequeno essa fonte
// serifada fica difícil de ler, então o corpo do site inteiro usa a Inter.
const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: "700",
});

// Tema da landing (verde-azulado + Plus Jakarta Sans). Só liga com NEXT_PUBLIC_TEMA=landing,
// definido em .env.development.local — ou seja, só no `npm run dev`. Produção segue igual.
const TEMA_LANDING = process.env.NEXT_PUBLIC_TEMA === "landing";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Consultório Psicologia",
  description: "Painel de agendamento e gestão do consultório",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Consultório Psicologia",
  },
  icons: {
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Deixa a página ir até a borda (atrás do notch / barra de gestos). Sem isso os
  // env(safe-area-inset-*) usados no menu e na barra de baixo valem sempre 0px.
  viewportFit: "cover",
  // No Android o teclado passa a encolher a área visível em vez de cobrir o rodapé.
  interactiveWidget: "resizes-content",
  // Nunca bloquear zoom: o campo em 16px (globals.css) resolve a causa do problema.
  userScalable: true,
  colorScheme: "light dark",
  // Valor inicial (tema claro). Quem decide o tema aqui é a classe .dark no <html>,
  // vinda do localStorage — então essa cor é corrigida já no script de boot abaixo e
  // a cada toque no botão de tema (ThemeToggle). Sem isso a barra de status do
  // celular fica branca por cima de um app escuro, e vice-versa.
  themeColor: "#ffffff",
};

const themeInitScript = `
(function () {
  var saved = localStorage.getItem('theme');
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  var isDark = saved ? saved === 'dark' : prefersDark;
  document.documentElement.classList.toggle('dark', isDark);
  // Alinha a barra de status do celular com o tema que acabou de ser aplicado.
  // A meta do Next pode ainda não estar no head quando isso roda, então cria se faltar.
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', isDark ? '#111111' : '#ffffff');
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfairDisplay.variable} ${jakarta.variable} h-full`}
      data-tema={TEMA_LANDING ? "landing" : undefined}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex antialiased" suppressHydrationWarning>
        <ClerkProvider
          localization={ptBR}
          appearance={{
            variables: {
              colorPrimary: TEMA_LANDING ? "#2f6f73" : "#27272a",
              colorBackground: "#ffffff",
              colorForeground: TEMA_LANDING ? "#1f2d33" : "#18181b",
              colorMutedForeground: TEMA_LANDING ? "#4b5b61" : "#71717a",
              colorInput: "#ffffff",
              colorInputForeground: TEMA_LANDING ? "#1f2d33" : "#18181b",
              colorBorder: TEMA_LANDING ? "#cfe3df" : "#e4e4e7",
              colorDanger: "#dc2626",
              // O Clerk deriva texto de botões a partir do modo escuro do sistema (prefers-color-scheme),
              // mesmo com o cartão branco: sem fixar, "Continuar com Google" ficava branco no branco e
              // o texto do "Continuar" ficava preto no botão escuro.
              colorPrimaryForeground: "#ffffff",
              colorNeutral: TEMA_LANDING ? "#1f2d33" : "#18181b",
              borderRadius: "14px",
              fontFamily: TEMA_LANDING ? "var(--font-jakarta), sans-serif" : "var(--font-inter), sans-serif",
            },
            elements: {
              card: TEMA_LANDING ? "border border-[#cfe3df] shadow-md" : "border border-[#e4e4e7] shadow-md",
              headerTitle: "hidden",
              socialButtonsBlockButton: "!text-[#3f3f46]",
              socialButtonsBlockButtonText: "!text-[#3f3f46]",
              formButtonPrimary: "!text-white",
              headerSubtitle: "hidden",
            },
          }}
        >
          <PwaRegister />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}