using DemoSocialMedia.Application.Posts.DTOs;
using MediatR;

namespace DemoSocialMedia.Application.Posts.Queries;

// CurrentUserId null ise (anonim) IsLiked/IsSaved false döner.
// Cursor, bir önceki sayfanın NextCursor değeridir (opak, base64).
// SavedOnly: sadece CurrentUserId'nin kaydettiği gönderiler.
public record GetFeedQuery(Guid? CurrentUserId, string? Cursor = null, int Limit = GetFeedQuery.DefaultLimit, bool SavedOnly = false) : IRequest<FeedPageDto>
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 50;
}
