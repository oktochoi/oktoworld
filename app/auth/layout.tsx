import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[436px] px-[18px] pt-12 md:pt-20">
      {children}
    </div>
  );
}
