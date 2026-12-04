using System.Security.Cryptography;
using System.Text;
using DemoSocialMedia.Domain.Entities;
using DemoSocialMedia.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;

namespace DemoSocialMedia.Application.Auth.Services;

public class RefreshTokenService : IRefreshTokenService
{
    private readonly AppDbContext _db;
    public TimeSpan Lifetime { get; }

    public RefreshTokenService(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        Lifetime = TimeSpan.FromDays(configuration.GetValue("Jwt:RefreshTokenDays", 14));
    }

    public (IssuedRefreshToken Issued, Guid Id) Create(Guid userId)
    {
        // 256 bit rastgele değer; tahmin edilemez olduğu için yavaş hash (bcrypt) gerekmez, SHA-256 yeterli.
        var raw = Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        var entity = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            TokenHash = Hash(raw),
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.Add(Lifetime)
        };
        _db.RefreshTokens.Add(entity);
        return (new IssuedRefreshToken(raw, entity.ExpiresAt), entity.Id);
    }

    public string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private static string Base64UrlEncode(byte[] bytes)
        => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
