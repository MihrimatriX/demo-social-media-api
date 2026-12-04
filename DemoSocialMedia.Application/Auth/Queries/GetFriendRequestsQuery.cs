using DemoSocialMedia.Application.Auth.DTOs;
using MediatR;
using DemoSocialMedia.Domain.Entities;

namespace DemoSocialMedia.Application.Auth.Queries
{
    public class GetFriendRequestsQuery : IRequest<List<FriendRequestDto>>
    {
        public Guid UserId { get; set; }
        public bool Incoming { get; set; } // true: bana gelen, false: benim gönderdiklerim
        public GetFriendRequestsQuery(Guid userId, bool incoming)
        {
            UserId = userId;
            Incoming = incoming;
        }
    }
} 