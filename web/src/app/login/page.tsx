"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEMO_CREDENTIALS, errorMessage, IS_DEMO } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState(IS_DEMO ? DEMO_CREDENTIALS.email : "");
  const [password, setPassword] = useState(IS_DEMO ? DEMO_CREDENTIALS.password : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      router.push("/");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-xl font-bold">Giriş yap</h1>
      {IS_DEMO && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">Demo hesabı hazır, sadece “Giriş”e bas.</p>}
      <label className="block space-y-1 text-sm">
        <span>E-posta</span>
        <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Şifre</span>
        <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="text-sm text-rose-500">{error}</p>}
      <button className="btn w-full" disabled={busy}>
        {busy ? "Giriş yapılıyor…" : "Giriş"}
      </button>
      <p className="text-center text-sm text-muted">
        Hesabın yok mu?{" "}
        <Link href="/register/" className="font-semibold text-brand-600 hover:underline">
          Kayıt ol
        </Link>
      </p>
    </form>
  );
}
