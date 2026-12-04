using DemoSocialMedia.Api.Extensions;
using DemoSocialMedia.Application.Auth.Commands;
using DemoSocialMedia.Application.Auth.DTOs;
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
        catch
        {
            // Geçersiz refresh token'ı tarayıcıda bırakmanın anlamı yok.
            DeleteAuthCookies();
            throw;
        }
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

    // HTTPS'te SameSite=None (farklı origin'deki frontend için), HTTP'de Lax.
    private CookieOptions CookieOptions(DateTimeOffset? expires, string path = "/") => new()
    {
        Path = path,
        HttpOnly = true,
        Secure = Request.IsHttps,
        SameSite = Request.IsHttps ? SameSiteMode.None : SameSiteMode.Lax,
        Expires = expires
    };
}
