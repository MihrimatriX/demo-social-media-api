using DemoSocialMedia.Application.Auth.DTOs;
using DemoSocialMedia.Application.Posts.DTOs;
using FluentValidation;

namespace DemoSocialMedia.Application.Common;

// Sınırlar EF konfigürasyonundaki HasMaxLength değerleriyle aynı tutulmalı; aksi halde DB hatası 500 olur.
public class LoginUserRequestValidator : AbstractValidator<LoginUserRequest>
{
    public LoginUserRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty();
        RuleFor(x => x.Password).NotEmpty();
    }
}

public class CreatePostRequestValidator : AbstractValidator<CreatePostRequest>
{
    public CreatePostRequestValidator()
    {
        RuleFor(x => x.Content).NotEmpty().MaximumLength(1000);
        // Sadece /api/files/upload'ın döndürdüğü biçim: rastgele bir nesne adı için imzalı URL üretilmesin.
        RuleFor(x => x.ImageUrl)
            .Matches(@"\A[0-9a-fA-F-]{36}\.(?i:jpe?g|png|gif|webp)\z").WithMessage("Geçersiz görsel. Yükleme yanıtındaki objectName değerini gönderin.")
            .When(x => !string.IsNullOrWhiteSpace(x.ImageUrl));
    }
}

public class CreateCommentRequestValidator : AbstractValidator<CreateCommentRequest>
{
    public CreateCommentRequestValidator() => RuleFor(x => x.Content).NotEmpty().MaximumLength(500);
}

public class CreateChatRoomRequestValidator : AbstractValidator<CreateChatRoomRequest>
{
    public CreateChatRoomRequestValidator()
    {
        RuleFor(x => x.Name).MaximumLength(100);
        RuleFor(x => x.MemberIds).NotNull().Must(m => m is null || m.Count <= 100).WithMessage("Bir odada en fazla 100 üye olabilir.");
    }
}

public class VerifyEmailRequestValidator : AbstractValidator<VerifyEmailRequest>
{
    public VerifyEmailRequestValidator() => RuleFor(x => x.Token).NotEmpty().MaximumLength(100);
}

public class SendMessageRequestValidator : AbstractValidator<SendMessageRequest>
{
    public SendMessageRequestValidator() => RuleFor(x => x.Content).NotEmpty().MaximumLength(2000);
}
