"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Spinner } from "@/components/RequireAuth";
import { errorMessage, getApi } from "@/lib/api";

// Token sayfa açılınca değil düğmeyle kullanılır: e-posta tarayıcıları linkleri önceden açıp tek kullanımlık token'ı harcamasın.
function VerifyEmail() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    if (!token) return;
    setState("busy");
    setError(null);
    try {
      await getApi().verifyEmail(token);
      setState("done");
    } catch (e) {
      setError(errorMessage(e));
      setState("idle");
    }
  }

  return (
    <div className="card mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-xl font-bold">E-posta doğrulama</h1>
      {!token && <p className="text-sm text-rose-500">Bağlantıda doğrulama kodu yok. E-postadaki bağlantıyı eksiksiz açtığından emin ol.</p>}
      {state === "done" ? (
        <p className="text-sm">
          E-posta adresin doğrulandı.{" "}
          <Link href="/" className="font-semibold text-brand-600 hover:underline">
            Akışa git
          </Link>
        </p>
      ) : (
        token && (
          <button className="btn w-full" onClick={verify} disabled={state === "busy"}>
            {state === "busy" ? "Doğrulanıyor…" : "E-postamı doğrula"}
          </button>
        )
      )}
      {error && <p className="text-sm text-rose-500">{error}</p>}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <VerifyEmail />
    </Suspense>
  );
}
