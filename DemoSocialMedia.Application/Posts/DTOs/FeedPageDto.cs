namespace DemoSocialMedia.Application.Posts.DTOs;

// NextCursor null ise daha eski gönderi yok.
public record FeedPageDto(List<PostDto> Items, string? NextCursor);
