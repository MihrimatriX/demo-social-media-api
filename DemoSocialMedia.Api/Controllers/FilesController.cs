using DemoSocialMedia.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DemoSocialMedia.Api.Controllers;

[Authorize]
public class FilesController : BaseController
{
    private const long MaxBytes = 5 * 1024 * 1024;

    private readonly IMinioService _minioService;
    public FilesController(IMinioService minioService) => _minioService = minioService;

    // Dönen objectName, POST /api/posts gövdesindeki imageUrl alanına verilir.
    // Tür, istemcinin beyan ettiği Content-Type'a ya da dosya adına göre değil, dosyanın ilk baytlarına göre belirlenir.
    [HttpPost("upload")]
    public async Task<IActionResult> Upload(IFormFile file)
    {
        if (file.Length == 0 || file.Length > MaxBytes)
            return Problem(detail: "Dosya boş olamaz ve 5 MB'ı aşamaz.", statusCode: StatusCodes.Status400BadRequest);
        if (await DetectImageTypeAsync(file) is not var (extension, contentType))
            return Problem(detail: "Sadece JPEG, PNG, GIF veya WebP yüklenebilir.", statusCode: StatusCodes.Status400BadRequest);

        var objectName = await _minioService.UploadFileAsync(file, extension, contentType);
        return Ok(new { url = await _minioService.GetImageUrlAsync(objectName), objectName });
    }

    private static async Task<(string Extension, string ContentType)?> DetectImageTypeAsync(IFormFile file)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false);
        return header.AsSpan(0, read) switch
        {
            [0xFF, 0xD8, 0xFF, ..] => (".jpg", "image/jpeg"),
            [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ..] => (".png", "image/png"),
            [0x47, 0x49, 0x46, 0x38, 0x37 or 0x39, 0x61, ..] => (".gif", "image/gif"), // GIF87a, GIF89a
            [0x52, 0x49, 0x46, 0x46, _, _, _, _, 0x57, 0x45, 0x42, 0x50, ..] => (".webp", "image/webp"), // RIFF....WEBP
            _ => null
        };
    }
}
