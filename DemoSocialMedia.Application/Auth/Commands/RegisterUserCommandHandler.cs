using System.Net;
using Microsoft.Extensions.Configuration;
using DemoSocialMedia.Application.Auth.Services;
using DemoSocialMedia.Application.Common;
using DemoSocialMedia.Domain.Entities;
using DemoSocialMedia.Infrastructure.Persistence;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace DemoSocialMedia.Application.Auth.Commands;

public class RegisterUserCommandHandler : IRequestHandler<RegisterUserCommand, RegisterUserResult>
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IVerificationTokenGenerator _tokenGenerator;
    private readonly IEmailSender _emailSender;
    private readonly IConfiguration _configuration;

    public RegisterUserCommandHandler(AppDbContext db, IPasswordHasher passwordHasher, IVerificationTokenGenerator tokenGenerator, IEmailSender emailSender, IConfiguration configuration)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _tokenGenerator = tokenGenerator;
        _emailSender = emailSender;
        _configuration = configuration;
    }

    public async Task<RegisterUserResult> Handle(RegisterUserCommand command, CancellationToken cancellationToken)
    {
        var req = command.Request;
        // KVKK/açık rıza ve alan kuralları RegisterUserRequestValidator'da; burada sadece benzersizlik.
        var email = req.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email, cancellationToken))
            throw new AppException(HttpStatusCode.Conflict, "Bu e-posta ile kayıtlı bir kullanıcı zaten var.");
        if (await _db.Users.AnyAsync(u => u.Nickname == req.Nickname, cancellationToken))
            throw new AppException(HttpStatusCode.Conflict, "Bu kullanıcı adı (nickname) zaten alınmış.");

        var user = new User
        {
            Id = Guid.NewGuid(),
            FirstName = req.FirstName,
            LastName = req.LastName,
            Email = email,
            PasswordHash = _passwordHasher.HashPassword(req.Password),
            DateOfBirth = req.DateOfBirth,
            NewsletterOptIn = req.NewsletterOptIn,
            IsAgreedKvkk = req.IsAgreedKvkk,
            IsAgreedConsent = req.IsAgreedConsent,
            Country = req.Country,
            Region = req.Region,
            ProfilePictureUrl = req.ProfilePictureUrl,
            Gender = req.Gender,
            ReferenceCode = req.ReferenceCode,
            Nickname = req.Nickname,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        _db.Users.Add(user);

        // Email doğrulama tokenı oluştur
        var token = _tokenGenerator.GenerateToken();
        var emailToken = new EmailVerificationToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            Token = token,
            ExpiresAt = DateTime.UtcNow.AddHours(24),
            IsUsed = false,
            CreatedAt = DateTime.UtcNow
        };
        _db.EmailVerificationTokens.Add(emailToken);
        await _db.SaveChangesAsync(cancellationToken);

        // E-posta gönder (mock)
        var verifyUrl = $"{_configuration["App:FrontendUrl"]?.TrimEnd('/')}/verify-email/?token={Uri.EscapeDataString(token)}";
        var subject = "E-posta Doğrulama";
        var body = $"Merhaba {WebUtility.HtmlEncode(user.FirstName)},<br/>Hesabınızı doğrulamak için <a href='{verifyUrl}'>buraya tıklayın</a>.";
        await _emailSender.SendEmailAsync(user.Email, subject, body);

        return new RegisterUserResult
        {
            UserId = user.Id,
            Email = user.Email,
            EmailVerificationSent = true
        };
    }
} 