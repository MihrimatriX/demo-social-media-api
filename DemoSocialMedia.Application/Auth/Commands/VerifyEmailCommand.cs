using System.Net;
using DemoSocialMedia.Application.Common;
using DemoSocialMedia.Infrastructure.Persistence;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace DemoSocialMedia.Application.Auth.Commands;

public record VerifyEmailCommand(string Token) : IRequest;

public class VerifyEmailCommandHandler : IRequestHandler<VerifyEmailCommand>
{
    private readonly AppDbContext _db;
    public VerifyEmailCommandHandler(AppDbContext db) => _db = db;

    public async Task Handle(VerifyEmailCommand request, CancellationToken cancellationToken)
    {
        // Tek UPDATE: aynı link iki kez tıklansa da token bir kez kullanılır.
        var now = DateTime.UtcNow;
        var used = await _db.EmailVerificationTokens
            .Where(t => t.Token == request.Token && !t.IsUsed && t.ExpiresAt > now)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.IsUsed, true), cancellationToken);

        if (used == 0)
            throw new AppException(HttpStatusCode.BadRequest, "Doğrulama bağlantısı geçersiz, kullanılmış ya da süresi dolmuş.");
    }
}
