using System.Net;
using System.Text;
using DemoSocialMedia.Application.Common;

namespace DemoSocialMedia.Application.Posts.Queries;

// Keyset (seek) sayfalama imleci: (CreatedAt, Id). Aynı anda oluşturulan gönderiler Id ile ayrışır,
// böylece offset sayfalamadaki gibi yeni gönderi gelince kayma/tekrar olmaz.
public readonly record struct FeedCursor(DateTime CreatedAt, Guid Id)
{
    public string Encode()
        => Convert.ToBase64String(Encoding.UTF8.GetBytes($"{CreatedAt.Ticks}:{Id:N}"))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static FeedCursor Decode(string value)
    {
        try
        {
            var b64 = value.Replace('-', '+').Replace('_', '/');
            b64 = b64.PadRight(b64.Length + (4 - b64.Length % 4) % 4, '=');
            var parts = Encoding.UTF8.GetString(Convert.FromBase64String(b64)).Split(':');
            return new FeedCursor(new DateTime(long.Parse(parts[0]), DateTimeKind.Utc), Guid.ParseExact(parts[1], "N"));
        }
        catch (Exception e) when (e is FormatException or ArgumentException or IndexOutOfRangeException or OverflowException)
        {
            throw new AppException(HttpStatusCode.BadRequest, "Geçersiz cursor.");
        }
    }
}
