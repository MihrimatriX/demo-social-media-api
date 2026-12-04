namespace DemoSocialMedia.Application.Auth.Services;

public interface IJwtTokenGenerator
{
    TimeSpan AccessTokenLifetime { get; }
    string GenerateToken(Guid userId, string email, string nickname);
}
