using DemoSocialMedia.Application.Posts.DTOs;
using DemoSocialMedia.Infrastructure.Persistence;
using DemoSocialMedia.Infrastructure.Services;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace DemoSocialMedia.Application.Posts.Queries;

public class GetFeedQueryHandler : IRequestHandler<GetFeedQuery, FeedPageDto>
{
    private readonly AppDbContext _db;
    private readonly IMinioService _minioService;
    public GetFeedQueryHandler(AppDbContext db, IMinioService minioService)
    {
        _db = db;
        _minioService = minioService;
    }

    public async Task<FeedPageDto> Handle(GetFeedQuery request, CancellationToken cancellationToken)
    {
        var uid = request.CurrentUserId;
        // Sayımlar SQL'de yapılır; eskiden navigation'lar yüklenmediği için hepsi 0 dönüyordu.
        var limit = Math.Clamp(request.Limit, 1, GetFeedQuery.MaxLimit);

        var query = _db.Posts.AsQueryable();
        if (request.SavedOnly) query = query.Where(p => p.Saves.Any(s => s.UserId == uid));
        if (!string.IsNullOrWhiteSpace(request.Cursor))
        {
            var c = FeedCursor.Decode(request.Cursor);
            query = query.Where(p => p.CreatedAt < c.CreatedAt || (p.CreatedAt == c.CreatedAt && p.Id.CompareTo(c.Id) < 0));
        }

        // Bir fazlasını çekip sonraki sayfa olup olmadığını ayrı bir COUNT sorgusu olmadan anlarız.
        var posts = await query
            .OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id)
            .Take(limit + 1)
            .Select(p => new PostDto
            {
                Id = p.Id,
                UserId = p.UserId,
                // Post'ta User navigation'ı yok; ilişkili alt sorgu tek bir LEFT JOIN/subquery'ye çevrilir.
                AuthorNickname = _db.Users.Where(u => u.Id == p.UserId).Select(u => u.Nickname).FirstOrDefault()!,
                AuthorProfilePictureUrl = _db.Users.Where(u => u.Id == p.UserId).Select(u => u.ProfilePictureUrl).FirstOrDefault(),
                Content = p.Content,
                ImageUrl = p.ImageUrl,
                CreatedAt = p.CreatedAt,
                LikeCount = p.Likes.Count,
                SaveCount = p.Saves.Count,
                CommentCount = p.Comments.Count,
                IsLiked = uid != null && p.Likes.Any(l => l.UserId == uid),
                IsSaved = uid != null && p.Saves.Any(s => s.UserId == uid),
                Comments = p.Comments.OrderByDescending(c => c.CreatedAt).Take(3)
                    .Select(c => new CommentDto { Id = c.Id, UserId = c.UserId, AuthorNickname = _db.Users.Where(u => u.Id == c.UserId).Select(u => u.Nickname).FirstOrDefault()!, Content = c.Content, CreatedAt = c.CreatedAt })
                    .ToList()
            })
            .ToListAsync(cancellationToken);

        string? nextCursor = null;
        if (posts.Count > limit)
        {
            posts.RemoveAt(limit);
            var last = posts[^1];
            nextCursor = new FeedCursor(last.CreatedAt, last.Id).Encode();
        }

        foreach (var p in posts)
            p.ImageUrl = string.IsNullOrWhiteSpace(p.ImageUrl) ? null : await _minioService.GetImageUrlAsync(p.ImageUrl);
        return new FeedPageDto(posts, nextCursor);
    }
}
