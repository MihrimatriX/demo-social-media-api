using System.Net;
using DemoSocialMedia.Application.Common;
using Microsoft.AspNetCore.Cors.Infrastructure;

namespace DemoSocialMedia.Api;

// Cookie ile kimlik doğrulandığı için (HTTPS'te SameSite=None) başka bir site kullanıcının tarayıcısından istek
// attırabilir. CORS yanıtın okunmasını engeller, isteğin işlenmesini engellemez: gövdesiz like/save/logout ve
// multipart upload preflight'sız gelir, WebSocket el sıkışmasına CORS hiç uygulanmaz.
// Tarayıcı bu isteklerde Origin'i her zaman gönderir; izinli listede ya da aynı host'ta değilse 403.
// Origin göndermeyen istemciler (curl, mobil, sunucu) CSRF'e konu olmadığı için geçer.
public static class OriginGuard
{
    public static IApplicationBuilder UseOriginGuard(this IApplicationBuilder app) => app.Use(async (context, next) =>
    {
        var request = context.Request;
        var origin = request.Headers.Origin.ToString();
        var safe = HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method);
        var webSocket = string.Equals(request.Headers.Upgrade, "websocket", StringComparison.OrdinalIgnoreCase);

        if (origin.Length > 0 && (!safe || webSocket) && !await IsTrustedAsync(context, origin))
            throw new AppException(HttpStatusCode.Forbidden, "Bu kaynaktan (origin) gelen isteklere izin verilmiyor.");

        await next();
    });

    private static async Task<bool> IsTrustedAsync(HttpContext context, string origin)
    {
        if (Uri.TryCreate(origin, UriKind.Absolute, out var uri)
            && string.Equals(uri.Authority, context.Request.Host.Value, StringComparison.OrdinalIgnoreCase))
            return true;

        // İzinli origin'ler tek yerde: Cors:Origins (varsayılan CORS policy'si).
        var policy = await context.RequestServices.GetRequiredService<ICorsPolicyProvider>().GetPolicyAsync(context, null);
        return policy?.IsOriginAllowed(origin) == true;
    }
}
