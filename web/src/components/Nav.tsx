"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

const links = [
  { href: "/", label: "Akış" },
  { href: "/saved/", label: "Kaydedilenler" },
  { href: "/friends/", label: "Arkadaşlar" },
  { href: "/chat/", label: "Sohbet" },
];

export function Nav() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--card)]/85 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-4">
        <Link href="/" className="mr-3 text-lg font-bold tracking-tight text-brand-600">
          demo<span className="text-[var(--fg)]">social</span>
        </Link>
        {user && (
          <div className="flex min-w-0 overflow-x-auto">
            {links.map((l) => {
              const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href.replace(/\/$/, ""));
              return (
                <Link key={l.href} href={l.href} className={`btn-ghost text-sm whitespace-nowrap ${active ? "!text-[var(--fg)] font-semibold" : ""}`}>
                  {l.label}
                </Link>
              );
            })}
          </div>
        )}
        <div className="ml-auto flex items-center gap-2 text-sm">
          {user ? (
            <>
              <span className="hidden text-muted sm:inline">@{user.nickname}</span>
              <button
                className="btn-ghost"
                onClick={async () => {
                  await logout();
                  router.push("/login/");
                }}
              >
                Çıkış
              </button>
            </>
          ) : (
            <>
              <Link href="/login/" className="btn-ghost">
                Giriş
              </Link>
              <Link href="/register/" className="btn !py-1.5">
                Kayıt ol
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
