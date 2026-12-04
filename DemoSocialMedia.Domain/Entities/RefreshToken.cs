namespace DemoSocialMedia.Domain.Entities;

// Ham token sadece istemcideki HttpOnly cookie'de durur; DB'de SHA-256 özeti saklanır.
// Döndürme (rotation): her /refresh eskisini iptal edip yenisini verir. İptal edilmiş bir token
// tekrar gelirse çalınmış sayılır ve kullanıcının tüm oturumları kapatılır (reuse detection).
public class RefreshToken
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public Guid? ReplacedById { get; set; }

    public bool IsActive(DateTime now) => RevokedAt == null && ExpiresAt > now;
}
