using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace DemoSocialMedia.Api;

// Kimlik endpoint'leri (login/register/refresh) için IP başına sabit pencere sınırı: brute-force ve
// kayıt spam'ini yavaşlatır. Limitler istek anında IConfiguration'dan okunur (testlerde değiştirilebilir).
// Not: Bir reverse proxy arkasında RemoteIpAddress proxy'nin IP'si olur; ForwardedHeaders ayarlanmalı.
public static class AuthRateLimit
{
    public const string Policy = "auth";

    public static IServiceCollection AddAuthRateLimiting(this IServiceCollection services)
        => services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (ctx, ct) =>
            {
                if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                    ctx.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();
                await ctx.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>().TryWriteAsync(new ProblemDetailsContext
                {
                    HttpContext = ctx.HttpContext,
                    ProblemDetails = { Status = StatusCodes.Status429TooManyRequests, Detail = "Çok fazla istek. Biraz bekleyip tekrar deneyin." }
                });
            };

            options.AddPolicy(Policy, http =>
            {
                var config = http.RequestServices.GetRequiredService<IConfiguration>();
                var permit = config.GetValue("RateLimiting:Auth:PermitLimit", 10);
                var window = TimeSpan.FromSeconds(config.GetValue("RateLimiting:Auth:WindowSeconds", 60));
                var key = http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permit,
                    Window = window,
                    QueueLimit = 0
                });
            });
        });
}
