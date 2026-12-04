namespace DemoSocialMedia.Application.Auth.Services;

public record IssuedRefreshToken(string Token, DateTime ExpiresAt);

public interface IRefreshTokenService
{
    TimeSpan Lifetime { get; }
    /// <summary>Yeni bir refresh token oluşturur ve DbContext'e ekler (SaveChanges çağıran tarafta).</summary>
    (IssuedRefreshToken Issued, Guid Id) Create(Guid userId);
    string Hash(string token);
}
