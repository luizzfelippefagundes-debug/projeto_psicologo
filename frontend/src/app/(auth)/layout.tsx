import Image from "next/image";
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh w-full flex-1 flex-col items-center justify-center p-4 bg-background">
      <div className="mb-8 flex justify-center">
        <Link href="https://clinic.noroestesistemas.com.br" title="Noroeste Clinic" className="transition-opacity hover:opacity-90">
          <Image
            src="/logos/noroeste-clinic-navy.png"
            alt="Noroeste Clinic"
            width={2518}
            height={317}
            className="h-10 w-auto object-contain dark:hidden"
            priority
          />
          <Image
            src="/logos/noroeste-clinic-branco.png"
            alt="Noroeste Clinic"
            width={2518}
            height={317}
            className="hidden h-10 w-auto object-contain dark:block"
            priority
          />
        </Link>
      </div>
      <div className="flex w-full items-center justify-center">
        {children}
      </div>
    </main>
  );
}
