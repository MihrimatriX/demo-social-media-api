// RFC 9457 ProblemDetails / ValidationProblemDetails yanıtlarını tek bir hata tipine indirger.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }

  static async fromResponse(res: Response): Promise<ApiError> {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      /* gövde JSON değil */
    }
    const b = (body ?? {}) as { detail?: string; title?: string; message?: string; errors?: Record<string, string[]> };
    const fieldErrors = Object.fromEntries(
      Object.entries(b.errors ?? {}).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v]),
    );
    const firstField = Object.values(fieldErrors)[0]?.[0];
    const message = b.detail ?? firstField ?? b.message ?? b.title ?? defaultMessage(res.status);
    return new ApiError(res.status, message, fieldErrors);
  }
}

function defaultMessage(status: number): string {
  if (status === 401) return "Oturum açmanız gerekiyor.";
  if (status === 403) return "Bu işlem için yetkiniz yok.";
  if (status === 404) return "Bulunamadı.";
  if (status === 429) return "Çok fazla istek. Biraz bekleyip tekrar deneyin.";
  return "Bir şeyler ters gitti.";
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Bir şeyler ters gitti.";
}
