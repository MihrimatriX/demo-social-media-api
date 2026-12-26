using Microsoft.AspNetCore.Http;

namespace DemoSocialMedia.Infrastructure.Services;

public interface IMinioService
{
    /// <summary>Dosyayı rastgele bir adla kaydeder ve nesne adını döner. Uzantı ve tür çağıran tarafta doğrulanmış olmalı.</summary>
    Task<string> UploadFileAsync(IFormFile file, string extension, string contentType);
    Task DeleteFileAsync(string fileName);
    Task<string> GetImageUrlAsync(string fileName);
}