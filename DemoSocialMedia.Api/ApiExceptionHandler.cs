using DemoSocialMedia.Application.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;

namespace DemoSocialMedia.Api;

// Handler'lardan fırlayan hataları ProblemDetails yanıtına çevirir (UseExceptionHandler üzerinden).
public sealed class ApiExceptionHandler : IExceptionHandler
{
    private readonly IProblemDetailsService _problemDetails;
    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(IProblemDetailsService problemDetails, ILogger<ApiExceptionHandler> logger)
    {
        _problemDetails = problemDetails;
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        var (status, detail) = exception switch
        {
            AppException app => ((int)app.Status, app.Message),
            // Handler'daki kontrol ile kayıt arasındaki yarış (ör. aynı anda iki like) unique index'e takılır.
            DbUpdateException => (StatusCodes.Status409Conflict, "İşlem eşzamanlı başka bir istekle çakıştı, tekrar deneyin."),
            _ => (StatusCodes.Status500InternalServerError, "Beklenmeyen bir hata oluştu.")
        };
        // .NET 10: TryHandleAsync true dönünce middleware artık kendisi loglamıyor.
        if (status >= 500) _logger.LogError(exception, "İşlenmeyen hata: {Path}", context.Request.Path);

        context.Response.StatusCode = status;
        return await _problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            Exception = exception,
            ProblemDetails = { Status = status, Detail = detail }
        });
    }
}
