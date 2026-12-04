using MediatR;

namespace DemoSocialMedia.Application.Auth.Commands;

// Geçerli refresh token'ı döndürür (eskisini iptal edip yeni erişim + refresh token verir).
public record RefreshTokenCommand(string? RefreshToken) : IRequest<LoginUserResult>;

// Çıkışta refresh token'ı iptal eder; token yoksa ya da zaten geçersizse sessizce geçer.
public record RevokeRefreshTokenCommand(string? RefreshToken) : IRequest;
