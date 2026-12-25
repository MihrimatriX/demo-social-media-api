using System.Text;
using FluentValidation;
using DemoSocialMedia.Application.Auth.DTOs;

namespace DemoSocialMedia.Application.Auth.Validators
{
    public class RegisterUserRequestValidator : AbstractValidator<RegisterUserRequest>
    {
        public RegisterUserRequestValidator()
        {
            // MaximumLength değerleri UserConfiguration'daki HasMaxLength ile aynı.
            RuleFor(x => x.FirstName)
                .NotEmpty().WithMessage("Ad alanı zorunludur.")
                .MaximumLength(50);
            RuleFor(x => x.LastName)
                .NotEmpty().WithMessage("Soyad alanı zorunludur.")
                .MaximumLength(50);
            RuleFor(x => x.Nickname)
                .NotEmpty().WithMessage("Kullanıcı adı zorunludur.")
                .MaximumLength(50);
            RuleFor(x => x.Email)
                .NotEmpty().WithMessage("E-posta zorunludur.")
                .EmailAddress().WithMessage("Geçerli bir e-posta adresi giriniz.")
                .MaximumLength(100);
            RuleFor(x => x.Country).MaximumLength(50);
            RuleFor(x => x.Region).MaximumLength(50);
            RuleFor(x => x.Gender).MaximumLength(10);
            RuleFor(x => x.ProfilePictureUrl)
                .MaximumLength(2048)
                .Must(url => Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp))
                .WithMessage("Profil fotoğrafı geçerli bir http(s) adresi olmalıdır.")
                .When(x => !string.IsNullOrWhiteSpace(x.ProfilePictureUrl));
            RuleFor(x => x.Password)
                .NotEmpty().WithMessage("Şifre zorunludur.")
                .MinimumLength(8).WithMessage("Şifre en az 8 karakter olmalıdır.")
                // BCrypt 72 bayttan sonrasını yok sayar; sessizce kısaltmak yerine reddet.
                .Must(p => p is null || Encoding.UTF8.GetByteCount(p) < 72).WithMessage("Şifre çok uzun (en fazla 71 bayt).")
                .Matches(@"[A-Z]").WithMessage("Şifre en az bir büyük harf içermelidir.")
                .Matches(@"[a-z]").WithMessage("Şifre en az bir küçük harf içermelidir.")
                .Matches(@"[0-9]").WithMessage("Şifre en az bir rakam içermelidir.")
                .Matches(@"[!@#$%^&*()_+\-=\[\]{};':""\\|,.<>\/?]").WithMessage("Şifre en az bir özel karakter içermelidir.");
            RuleFor(x => x.DateOfBirth)
                .NotEmpty().WithMessage("Doğum tarihi zorunludur.")
                .Must(date => date < DateOnly.FromDateTime(DateTime.UtcNow)).WithMessage("Geçerli bir doğum tarihi giriniz.");
            RuleFor(x => x.IsAgreedKvkk)
                .Equal(true).WithMessage("KVKK metnini onaylamalısınız.");
            RuleFor(x => x.IsAgreedConsent)
                .Equal(true).WithMessage("Açık rıza metnini onaylamalısınız.");
        }
    }
}