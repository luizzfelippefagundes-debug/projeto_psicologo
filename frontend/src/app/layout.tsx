import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Noroeste Clinic — Gestão para Psicólogos e Clínicas",
  description: "Painel de agendamento, prontuário com IA e gestão do consultório",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Noroeste Clinic",
  },
  icons: {
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#2f6f73",
};

const themeInitScript = `
(function () {
  var saved = localStorage.getItem('theme');
  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  var isDark = saved ? saved === 'dark' : prefersDark;
  document.documentElement.classList.toggle('dark', isDark);
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex antialiased" suppressHydrationWarning>
        <ClerkProvider
          localization={ptBR}
          appearance={{
            variables: {
              colorPrimary: "#2f6f73",
              colorBackground: "#ffffff",
              colorForeground: "#1f2d33",
              colorMutedForeground: "#5e7178",
              colorInput: "#ffffff",
              colorInputForeground: "#1f2d33",
              colorBorder: "#dbe7e4",
              colorDanger: "#dc2626",
              borderRadius: "14px",
              fontFamily: "var(--font-jakarta), sans-serif",
            },
            elements: {
              card: "border border-[#dbe7e4] shadow-md",
              headerTitle: "hidden",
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
