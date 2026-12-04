namespace DemoSocialMedia.Application.Auth.DTOs;

// User: gelen isteklerde gönderen, giden isteklerde alıcı (karşı taraf).
public record FriendRequestDto(Guid Id, UserSummaryDto User, DateTime CreatedAt);
