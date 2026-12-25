using System.Net;
using DemoSocialMedia.Application.Common;
using DemoSocialMedia.Infrastructure.Persistence;
using DemoSocialMedia.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace DemoSocialMedia.Application.Posts.Commands;

public record DeletePostCommand(Guid PostId, Guid UserId) : IRequest;

public class DeletePostCommandHandler : IRequestHandler<DeletePostCommand>
{
    private readonly AppDbContext _db;
    private readonly IMinioService _minioService;
    private readonly ILogger<DeletePostCommandHandler> _logger;

    public DeletePostCommandHandler(AppDbContext db, IMinioService minioService, ILogger<DeletePostCommandHandler> logger)
    {
        _db = db;
        _minioService = minioService;
        _logger = logger;
    }

    public async Task Handle(DeletePostCommand request, CancellationToken cancellationToken)
    {
        var post = await _db.Posts.Where(p => p.Id == request.PostId)
            .Select(p => new { p.UserId, p.ImageUrl })
            .FirstOrDefaultAsync(cancellationToken)
            ?? throw new AppException(HttpStatusCode.NotFound, "Gönderi bulunamadı.");
        if (post.UserId != request.UserId)
            throw new AppException(HttpStatusCode.Forbidden, "Sadece kendi gönderinizi silebilirsiniz.");

        // Yorum, beğeni ve kayıtlar veritabanındaki ON DELETE CASCADE ile silinir.
        await _db.Posts.Where(p => p.Id == request.PostId).ExecuteDeleteAsync(cancellationToken);

        // Aynı objectName başka bir gönderide de kullanılıyorsa görsel kalır.
        if (string.IsNullOrWhiteSpace(post.ImageUrl) || await _db.Posts.AnyAsync(p => p.ImageUrl == post.ImageUrl, cancellationToken))
            return;
        try
        {
            await _minioService.DeleteFileAsync(post.ImageUrl);
        }
        catch (Exception e)
        {
            // Gönderi silindi; depolama hatası yüzünden isteği başarısız saymanın anlamı yok.
            _logger.LogWarning(e, "Silinen gönderinin görseli kaldırılamadı: {ObjectName}", post.ImageUrl);
        }
    }
}
