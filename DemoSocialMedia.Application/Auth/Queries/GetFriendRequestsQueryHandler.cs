using DemoSocialMedia.Domain.Entities;
using DemoSocialMedia.Application.Auth.DTOs;
using MediatR;
using Microsoft.EntityFrameworkCore;
using DemoSocialMedia.Infrastructure.Persistence;

namespace DemoSocialMedia.Application.Auth.Queries
{
    public class GetFriendRequestsQueryHandler : IRequestHandler<GetFriendRequestsQuery, List<FriendRequestDto>>
    {
        private readonly AppDbContext _db;
        public GetFriendRequestsQueryHandler(AppDbContext db)
        {
            _db = db;
        }

        // Karşı tarafın nickname'i ile döner; istemci id'den kullanıcı adını ayrıca sorgulamak zorunda kalmaz.
        public async Task<List<FriendRequestDto>> Handle(GetFriendRequestsQuery request, CancellationToken cancellationToken)
        {
            var uid = request.UserId;
            var pending = _db.FriendRequests.Where(fr => fr.Status == "Pending"
                && (request.Incoming ? fr.ReceiverId == uid : fr.SenderId == uid));

            return await (from fr in pending
                          join u in _db.Users on (request.Incoming ? fr.SenderId : fr.ReceiverId) equals u.Id
                          orderby fr.CreatedAt descending
                          select new FriendRequestDto(fr.Id, new UserSummaryDto { Id = u.Id, Nickname = u.Nickname, ProfilePictureUrl = u.ProfilePictureUrl }, fr.CreatedAt))
                .ToListAsync(cancellationToken);
        }
    }
} 