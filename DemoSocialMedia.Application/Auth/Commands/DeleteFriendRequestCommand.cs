using System.Net;
using DemoSocialMedia.Application.Common;
using DemoSocialMedia.Infrastructure.Persistence;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace DemoSocialMedia.Application.Auth.Commands;

// UserId isteğin alıcısı (reddeder) ya da göndereni (geri çeker) olabilir.
public record DeleteFriendRequestCommand(Guid RequestId, Guid UserId) : IRequest;

public class DeleteFriendRequestCommandHandler : IRequestHandler<DeleteFriendRequestCommand>
{
    private readonly AppDbContext _db;
    public DeleteFriendRequestCommandHandler(AppDbContext db) => _db = db;

    public async Task Handle(DeleteFriendRequestCommand request, CancellationToken cancellationToken)
    {
        var deleted = await _db.FriendRequests
            .Where(fr => fr.Id == request.RequestId && fr.Status == "Pending"
                && (fr.ReceiverId == request.UserId || fr.SenderId == request.UserId))
            .ExecuteDeleteAsync(cancellationToken);

        if (deleted == 0)
            throw new AppException(HttpStatusCode.NotFound, "Bekleyen istek bulunamadı.");
    }
}
