using System.Net;
using DemoSocialMedia.Application.Auth.Services;
using DemoSocialMedia.Application.Common;
using DemoSocialMedia.Infrastructure.Persistence;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace DemoSocialMedia.Application.Auth.Commands;

public class RefreshTokenCommandHandler : IRequestHandler<RefreshTokenCommand, LoginUserResult>
{
    private readonly AppDbContext _db;
    private readonly IRefreshTokenService _refreshTokens;
    private readonly IJwtTokenGenerator _jwt;
    private readonly ILogger<RefreshTokenCommandHandler> _logger;

    public RefreshTokenCommandHandler(AppDbContext db, IRefreshTokenService refreshTokens, IJwtTokenGenerator jwt, ILogger<RefreshTokenCommandHandler> logger)
    {
        _db = db;
        _refreshTokens = refreshTokens;
        _jwt = jwt;
        _logger = logger;
    }

    public async Task<LoginUserResult> Handle(RefreshTokenCommand command, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.RefreshToken))
            throw new AppException(HttpStatusCode.Unauthorized, "Oturum yenilenemedi.");

        var hash = _refreshTokens.Hash(command.RefreshToken);
        var token = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);
        var now = DateTime.UtcNow;

        if (token == null)
            throw new AppException(HttpStatusCode.Unauthorized, "Oturum yenilenemedi.");

        if (token.RevokedAt != null)
        {
            // Döndürülmüş/iptal edilmiş bir token tekrar kullanıldı: büyük olasılıkla çalındı.
            // Kullanıcının bütün aktif refresh token'larını iptal et, herkes yeniden giriş yapsın.
            _logger.LogWarning("İptal edilmiş refresh token tekrar kullanıldı. UserId={UserId}", token.UserId);
            await _db.RefreshTokens
                .Where(t => t.UserId == token.UserId && t.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), cancellationToken);
            throw new AppException(HttpStatusCode.Unauthorized, "Oturum yenilenemedi.");
        }

        if (token.ExpiresAt <= now)
            throw new AppException(HttpStatusCode.Unauthorized, "Oturumun süresi doldu, tekrar giriş yapın.");

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == token.UserId, cancellationToken)
                   ?? throw new AppException(HttpStatusCode.Unauthorized, "Oturum yenilenemedi.");

        var (issued, newId) = _refreshTokens.Create(user.Id);
        token.RevokedAt = now;
        token.ReplacedById = newId;
        await _db.SaveChangesAsync(cancellationToken);

        return new LoginUserResult
        {
            UserId = user.Id,
            Email = user.Email,
            Nickname = user.Nickname,
            Token = _jwt.GenerateToken(user.Id, user.Email, user.Nickname),
            RefreshToken = issued.Token,
            RefreshTokenExpiresAt = issued.ExpiresAt
        };
    }
}

public class RevokeRefreshTokenCommandHandler : IRequestHandler<RevokeRefreshTokenCommand>
{
    private readonly AppDbContext _db;
    private readonly IRefreshTokenService _refreshTokens;

    public RevokeRefreshTokenCommandHandler(AppDbContext db, IRefreshTokenService refreshTokens)
    {
        _db = db;
        _refreshTokens = refreshTokens;
    }

    public async Task Handle(RevokeRefreshTokenCommand command, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.RefreshToken)) return;
        var hash = _refreshTokens.Hash(command.RefreshToken);
        var now = DateTime.UtcNow;
        await _db.RefreshTokens
            .Where(t => t.TokenHash == hash && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), cancellationToken);
    }
}
