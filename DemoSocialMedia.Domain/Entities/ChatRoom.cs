using System;

namespace DemoSocialMedia.Domain.Entities
{
    public class ChatRoom
    {
        public Guid Id { get; set; }
        public string? Name { get; set; }
        public bool IsGroupChat { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Birebir odalarda iki üyenin sıralı id'leri ("a:b"); unique index aynı ikili için ikinci odayı engeller.
        // Grup odalarında null.
        public string? DirectKey { get; set; }

        public static string CreateDirectKey(Guid a, Guid b)
        {
            var (x, y) = (a.ToString(), b.ToString());
            return string.CompareOrdinal(x, y) < 0 ? $"{x}:{y}" : $"{y}:{x}";
        }
    }
} 