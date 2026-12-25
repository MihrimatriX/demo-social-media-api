using System.Net;
using DemoSocialMedia.Api.Extensions;
using DemoSocialMedia.Application.Auth.Commands;
using DemoSocialMedia.Application.Auth.DTOs;
using DemoSocialMedia.Application.Common;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DemoSocialMedia.Api.Controllers;

public class AuthController : BaseController
{
    public const string TokenCookie = "token";
    public const string RefreshCookie = "refreshToken";
    // Refresh token sadece auth endpoint'lerine gitsin; diğer isteklerde taşınmasın.
    private const string RefreshCookiePath = "/api/auth";

    private readonly IMediator _mediator;
    public AuthController(IMediator mediator) => _mediator = mediator;

    // Sınır sadece kimlik bilgisi alan uçlarda: /me ve /refresh her sayfa yüklemesinde çağrılır,
    // onları da saysaydık normal gezinen kullanıcı birkaç sayfada 429 alırdı.
    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterUserRequest request)
        => Ok(await _mediator.Send(new RegisterUserCommand(request)));

    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginUserRequest request)
    {
        var result = await _mediator.Send(new LoginUserCommand(request));
        SetAuthCookies(result);
        return Ok(new { result.UserId, result.Email, result.Nickname });
    }

    // Erişim token'ı kısa ömürlü (varsayılan 15 dk). İstemci 401 alınca bunu çağırıp tekrar dener.
    // Her çağrıda refresh token döndürülür; eski token bir daha kullanılamaz.
    [AllowAnonymous]
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh()
    {
        try
        {
            var result = await _mediator.Send(new RefreshTokenCommand(Request.Cookies[RefreshCookie]));
            SetAuthCookies(result);
            return Ok(new { result.UserId, result.Email, result.Nickname });
        }
        catch (AppException e) when (e.Status == HttpStatusCode.Unauthorized)
        {
            // Geçersiz token tarayıcıda kalırsa her sayfa açılışında tekrar gelir ve "tekrar kullanım" sayılıp
            // kullanıcının diğer oturumlarını da kapatır. Yanıt burada dönmeli: exception yeniden fırlatılırsa
            // UseExceptionHandler header'ları temizler ve cookie silme istemciye hiç ulaşmaz.
            DeleteAuthCookies();
            return Problem(detail: e.Message, statusCode: (int)e.Status);
        }
    }

    // E-postadaki link frontend'in /verify-email sayfasına gider, sayfa token'ı buraya gönderir.
    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    [HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(VerifyEmailRequest request)
    {
        await _mediator.Send(new VerifyEmailCommand(request.Token));
        return NoContent();
    }

    // HttpOnly cookie'yi JS silemez; çıkış sunucudan yapılmalı. Silme, aynı SameSite/Secure ile yazılmalı.
    [AllowAnonymous]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await _mediator.Send(new RevokeRefreshTokenCommand(Request.Cookies[RefreshCookie]));
        DeleteAuthCookies();
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me() => Ok(new { userId = CurrentUserId, email = User.GetEmail(), nickname = User.GetNickname() });

    private void SetAuthCookies(LoginUserResult result)
    {
        var accessLifetime = HttpContext.RequestServices.GetRequiredService<Application.Auth.Services.IJwtTokenGenerator>().AccessTokenLifetime;
        Response.Cookies.Append(TokenCookie, result.Token, CookieOptions(DateTimeOffset.UtcNow.Add(accessLifetime)));
        Response.Cookies.Append(RefreshCookie, result.RefreshToken, CookieOptions(result.RefreshTokenExpiresAt, RefreshCookiePath));
    }

    private void DeleteAuthCookies()
    {
        Response.Cookies.Delete(TokenCookie, CookieOptions(null));
        Response.Cookies.Delete(RefreshCookie, CookieOptions(null, RefreshCookiePath));
    }

    // HTTPS'te SameSite=None (farklı origin'deki frontend için), yerel HTTP'de Lax.
    // Development dışında her zaman Secure: TLS'i sonlandıran proxy arkasında Request.IsHttps false görünebilir.
    private CookieOptions CookieOptions(DateTimeOffset? expires, string path = "/")
    {
        var secure = Request.IsHttps || !HttpContext.RequestServices.GetRequiredService<IHostEnvironment>().IsDevelopment();
        return new()
        {
            Path = path,
            HttpOnly = true,
            Secure = secure,
            SameSite = secure ? SameSiteMode.None : SameSiteMode.Lax,
            Expires = expires
        };
    }
}
