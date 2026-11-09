export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh w-full flex-1 items-center justify-center p-4 bg-background">
      <div className="flex w-full items-center justify-center">
        {children}
      </div>
    </main>
  );
}
