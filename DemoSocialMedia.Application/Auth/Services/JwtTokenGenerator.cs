using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Extensions.Configuration;

namespace DemoSocialMedia.Application.Auth.Services;

public class JwtTokenGenerator : IJwtTokenGenerator
{
    private readonly string _secret;

    // Kısa ömürlü erişim token'ı; süre dolunca istemci /api/auth/refresh çağırır.
    public TimeSpan AccessTokenLifetime { get; }

    public JwtTokenGenerator(IConfiguration configuration)
    {
        _secret = configuration["Jwt:Key"] ?? throw new ArgumentNullException("Jwt:Key not found in configuration");
        AccessTokenLifetime = TimeSpan.FromMinutes(configuration.GetValue("Jwt:AccessTokenMinutes", 15));
    }

    public string GenerateToken(Guid userId, string email, string nickname)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.UTF8.GetBytes(_secret);
        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, email),
                new Claim("nickname", nickname)
            }),
            Expires = DateTime.UtcNow.Add(AccessTokenLifetime),
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256Signature)
        };
        var token = tokenHandler.CreateToken(tokenDescriptor);
        return tokenHandler.WriteToken(token);
    }
}