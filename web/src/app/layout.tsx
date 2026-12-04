import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { DemoBanner } from "@/components/DemoBanner";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Demo Social",
  description: "Demo Social Media API için Next.js istemcisi",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="min-h-dvh antialiased">
        <AuthProvider>
          <DemoBanner />
          <Nav />
          <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
