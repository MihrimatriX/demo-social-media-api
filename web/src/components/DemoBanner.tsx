"use client";

import { getApi, IS_DEMO } from "@/lib/api";
import { MockApi } from "@/lib/api/mock";

export function DemoBanner() {
  if (!IS_DEMO) return null;
  const reset = () => {
    const api = getApi();
    if (api instanceof MockApi) api.reset();
    window.location.reload();
  };
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      Demo modu: API yok, veriler tarayıcında saklanıyor.{" "}
      <button onClick={reset} className="font-semibold underline underline-offset-2">
        Demo verisini sıfırla
      </button>
    </div>
  );
}
