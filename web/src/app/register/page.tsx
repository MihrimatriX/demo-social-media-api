"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { RegisterRequest } from "@/lib/types";

const initial: RegisterRequest = {
  firstName: "",
  lastName: "",
  nickname: "",
  email: "",
  password: "",
  dateOfBirth: "",
  isAgreedKvkk: false,
  isAgreedConsent: false,
  newsletterOptIn: false,
};

// Şifre kuralları API'deki RegisterUserRequestValidator ile aynı; sunucu yine de son sözü söyler.
const passwordRules: [RegExp, string][] = [
  [/.{8,}/, "en az 8 karakter"],
  [/[A-Z]/, "büyük harf"],
  [/[a-z]/, "küçük harf"],
  [/[0-9]/, "rakam"],
  [/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, "özel karakter"],
];

export default function RegisterPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const set = <K extends keyof RegisterRequest>(k: K, v: RegisterRequest[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await getApi().register(form);
      await login(form.email, form.password);
      router.push("/");
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError) setFieldErrors(e.fieldErrors);
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof RegisterRequest, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <input className="input" required value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} {...props} />
      {fieldErrors[k]?.map((m) => (
        <span key={m} className="block text-xs text-rose-500">
          {m}
        </span>
      ))}
    </label>
  );

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-xl font-bold">Kayıt ol</h1>
      <div className="grid grid-cols-2 gap-3">
        {field("firstName", "Ad", { maxLength: 50 })}
        {field("lastName", "Soyad", { maxLength: 50 })}
      </div>
      {field("nickname", "Kullanıcı adı", { maxLength: 50 })}
      {field("email", "E-posta", { type: "email", autoComplete: "email", maxLength: 100 })}
      {field("password", "Şifre", { type: "password", autoComplete: "new-password" })}
      <ul className="flex flex-wrap gap-1.5 text-xs">
        {passwordRules.map(([re, label]) => (
          <li key={label} className={`rounded-full px-2 py-0.5 ${re.test(form.password) ? "bg-emerald-100 text-emerald-800" : "bg-[var(--bg)] text-muted"}`}>
            {label}
          </li>
        ))}
      </ul>
      {field("dateOfBirth", "Doğum tarihi", { type: "date", max: new Date().toISOString().slice(0, 10) })}
      <div className="space-y-2 text-sm">
        <label className="flex gap-2">
          <input type="checkbox" required checked={form.isAgreedKvkk} onChange={(e) => set("isAgreedKvkk", e.target.checked)} /> KVKK aydınlatma metnini okudum.
        </label>
        <label className="flex gap-2">
          <input type="checkbox" required checked={form.isAgreedConsent} onChange={(e) => set("isAgreedConsent", e.target.checked)} /> Açık rıza metnini onaylıyorum.
        </label>
        <label className="flex gap-2">
          <input type="checkbox" checked={form.newsletterOptIn} onChange={(e) => set("newsletterOptIn", e.target.checked)} /> Bülten almak istiyorum.
        </label>
      </div>
      {error && <p className="text-sm text-rose-500">{error}</p>}
      <button className="btn w-full" disabled={busy}>
        {busy ? "Kaydediliyor…" : "Kayıt ol"}
      </button>
      <p className="text-center text-sm text-muted">
        Zaten hesabın var mı?{" "}
        <Link href="/login/" className="font-semibold text-brand-600 hover:underline">
          Giriş yap
        </Link>
      </p>
    </form>
  );
}
