using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace DemoSocialMedia.Api.Tests;

public class RefreshTokenAndRateLimitTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;
    public RefreshTokenAndRateLimitTests(TestAppFactory factory) => _factory = factory;

    private static string? CookieValue(HttpResponseMessage resp, string name)
        => resp.Headers.TryGetValues("Set-Cookie", out var all)
            ? all.Where(c => c.StartsWith(name + "=", StringComparison.Ordinal))
                 .Select(c => c[(name.Length + 1)..].Split(';')[0])
                 .FirstOrDefault()
            : null;

    private async Task<(HttpResponseMessage Login, string Email)> RegisterAndLogin(HttpClient client, string tag)
    {
        var reg = TestJson.NewRegisterRequest($"{tag}@test.local", tag);
        (await client.PostAsJsonAsync("/api/auth/register", reg)).StatusCode.Should().Be(HttpStatusCode.OK);
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = reg.Email, password = reg.Password });
        login.StatusCode.Should().Be(HttpStatusCode.OK);
        return (login, reg.Email);
    }

    [Fact]
    public async Task Login_sets_refresh_cookie_and_refresh_rotates_it()
    {
        var client = _factory.CreateClient();
        var (login, _) = await RegisterAndLogin(client, "rt1");

        var firstRefresh = CookieValue(login, "refreshToken");
        firstRefresh.Should().NotBeNullOrEmpty();
        login.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith("refreshToken=")).Should()
            .Contain("path=/api/auth").And.Contain("httponly");

        var refresh = await client.PostAsync("/api/auth/refresh", null);
        refresh.StatusCode.Should().Be(HttpStatusCode.OK);
        var secondRefresh = CookieValue(refresh, "refreshToken");
        secondRefresh.Should().NotBeNullOrEmpty().And.NotBe(firstRefresh);
        CookieValue(refresh, "token").Should().NotBeNullOrEmpty();

        (await client.GetAsync("/api/auth/me")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Reusing_a_rotated_refresh_token_revokes_the_whole_family()
    {
        var client = _factory.CreateClient();
        var (login, _) = await RegisterAndLogin(client, "rt2");
        var stolen = CookieValue(login, "refreshToken")!;

        // Meşru istemci döndürür.
        (await client.PostAsync("/api/auth/refresh", null)).StatusCode.Should().Be(HttpStatusCode.OK);

        // Saldırgan eski token'ı kullanır → 401 ve tüm oturumlar iptal.
        var attacker = _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        req.Headers.Add("Cookie", $"refreshToken={stolen}");
        (await attacker.SendAsync(req)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // Meşru istemcinin güncel token'ı da artık geçersiz.
        (await client.PostAsync("/api/auth/refresh", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logout_revokes_refresh_token_and_refresh_without_cookie_is_401()
    {
        var client = _factory.CreateClient();
        var (login, _) = await RegisterAndLogin(client, "rt3");
        var token = CookieValue(login, "refreshToken")!;

        (await client.PostAsync("/api/auth/logout", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var raw = _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        req.Headers.Add("Cookie", $"refreshToken={token}");
        (await raw.SendAsync(req)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await raw.PostAsync("/api/auth/refresh", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Auth_endpoints_are_rate_limited()
    {
        using var limited = _factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, cfg) =>
            cfg.AddInMemoryCollection(new Dictionary<string, string?> { ["RateLimiting:Auth:PermitLimit"] = "3" })));
        var client = limited.CreateClient();

        for (var i = 0; i < 3; i++)
            (await client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@test.local", password = "x-Pass123!" }))
                .StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var blocked = await client.PostAsJsonAsync("/api/auth/login", new { email = "nobody@test.local", password = "x-Pass123!" });
        blocked.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        blocked.Headers.Contains("Retry-After").Should().BeTrue();

        // Diğer endpoint'ler, /me ve /refresh dahil, etkilenmez (her sayfa yüklemesinde çağrılırlar).
        (await client.GetAsync("/api/posts")).StatusCode.Should().Be(HttpStatusCode.OK);
        (await client.GetAsync("/api/auth/me")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await client.PostAsync("/api/auth/refresh", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
