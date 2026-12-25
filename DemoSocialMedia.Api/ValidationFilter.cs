using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace DemoSocialMedia.Api;

// Action parametreleri için kayıtlı FluentValidation kuralını çalıştırır; hata varsa [ApiController]'ın
// ürettiği ile aynı 400 ValidationProblemDetails yanıtını döner.
// (Kullanımdan kaldırılan FluentValidation.AspNetCore paketinin otomatik doğrulamasının yerine.)
public sealed class ValidationFilter(IOptions<ApiBehaviorOptions> apiBehavior) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        foreach (var argument in context.ActionArguments.Values)
        {
            if (argument is null) continue;
            var validatorType = typeof(IValidator<>).MakeGenericType(argument.GetType());
            if (context.HttpContext.RequestServices.GetService(validatorType) is not IValidator validator) continue;

            var result = await validator.ValidateAsync(new ValidationContext<object>(argument), context.HttpContext.RequestAborted);
            foreach (var error in result.Errors)
                context.ModelState.AddModelError(error.PropertyName, error.ErrorMessage);
        }

        if (context.ModelState.IsValid)
            await next();
        else
            context.Result = apiBehavior.Value.InvalidModelStateResponseFactory(context);
    }
}
