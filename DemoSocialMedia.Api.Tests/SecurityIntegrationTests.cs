using System.Net;
using System.Net.Http.Json;
using DemoSocialMedia.Application.Auth.Commands;
using DemoSocialMedia.Application.Auth.DTOs;
using DemoSocialMedia.Application.Posts.DTOs;
using DemoSocialMedia.Infrastructure.Persistence;
using DemoSocialMedia.Infrastructure.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DemoSocialMedia.Api.Tests;

public class SecurityIntegrationTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;
    public SecurityIntegrationTests(TestAppFactory factory) => _factory = factory;

    private async Task<(HttpClient Client, Guid UserId)> NewUser(string tag)
    {
        var req = TestJson.NewRegisterRequest($"{tag}@test.local", tag);
        var client = _factory.CreateClient();
        var user = await (await client.PostAsJsonAsync("/api/auth/register", req)).ReadAsAsync<RegisterUserResult>();
        return (client.WithBearer(user.UserId, req.Email, req.Nickname), user.UserId);
    }

    private static HttpRequestMessage WithOrigin(HttpMethod method, string url, string origin)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Add("Origin", origin);
        return req;
    }

    [Theory]
    [InlineData("https://evil.example", HttpStatusCode.Forbidden)]
    [InlineData("null", HttpStatusCode.Forbidden)] // sandbox'lı iframe
    [InlineData("http://localhost:3000", HttpStatusCode.OK)] // Cors:Origins
    [InlineData("http://localhost", HttpStatusCode.OK)] // aynı host (Swagger UI)
    public async Task State_changing_requests_are_only_accepted_from_trusted_origins(string origin, HttpStatusCode expected)
    {
        var (client, _) = await NewUser($"origin{Guid.NewGuid():N}"[..20]);
        var post = await (await client.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "x" })).ReadAsAsync<PostDto>();

        (await client.SendAsync(WithOrigin(HttpMethod.Post, $"/api/posts/{post.Id}/like", origin))).StatusCode.Should().Be(expected);
        // Okuma istekleri etkilenmez; yanıtın okunmasını zaten CORS sınırlar.
        (await client.SendAsync(WithOrigin(HttpMethod.Get, "/api/posts", origin))).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task WebSocket_handshake_from_untrusted_origin_is_rejected()
    {
        var (client, _) = await NewUser("wsorigin");
        var req = WithOrigin(HttpMethod.Get, "/chathub", "https://evil.example");
        req.Headers.Add("Connection", "Upgrade");
        req.Headers.Add("Upgrade", "websocket");
        (await client.SendAsync(req)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Failed_refresh_clears_auth_cookies()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        req.Headers.Add("Cookie", "refreshToken=gecersiz");

        var resp = await client.SendAsync(req);

        resp.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var cookies = resp.Headers.GetValues("Set-Cookie").ToList();
        cookies.Should().Contain(c => c.StartsWith("refreshToken=;") && c.Contains("1970"));
        cookies.Should().Contain(c => c.StartsWith("token=;") && c.Contains("1970"));
    }

    [Fact]
    public async Task Verify_email_token_works_once()
    {
        var (client, userId) = await NewUser("verify1");
        string token;
        using (var scope = _factory.Services.CreateScope())
            token = await scope.ServiceProvider.GetRequiredService<AppDbContext>().EmailVerificationTokens
                .Where(t => t.UserId == userId).Select(t => t.Token).SingleAsync();

        (await client.PostAsJsonAsync("/api/auth/verify-email", new { token })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await client.PostAsJsonAsync("/api/auth/verify-email", new { token })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await client.PostAsJsonAsync("/api/auth/verify-email", new { token = "yok" })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Post_image_must_be_an_uploaded_object_name()
    {
        var (client, _) = await NewUser("imgname");
        foreach (var bad in new[] { "https://evil.example/x.png", "../secret.png", $"{Guid.NewGuid()}.html" })
            (await client.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "x", ImageUrl = bad }))
                .StatusCode.Should().Be(HttpStatusCode.BadRequest, bad);
        (await client.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "x", ImageUrl = $"{Guid.NewGuid()}.jpg" }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Only_owner_can_delete_post_and_its_image_is_removed()
    {
        var (owner, _) = await NewUser("delowner");
        var (other, _) = await NewUser("delother");
        var image = $"{Guid.NewGuid()}.png";
        var post = await (await owner.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "sil", ImageUrl = image })).ReadAsAsync<PostDto>();
        await other.PostAsJsonAsync($"/api/posts/{post.Id}/comments", new CreateCommentRequest { Content = "yorum" });
        await other.PostAsync($"/api/posts/{post.Id}/like", null);

        (await other.DeleteAsync($"/api/posts/{post.Id}")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await owner.DeleteAsync($"/api/posts/{post.Id}")).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await owner.GetAsync($"/api/posts/{post.Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await owner.DeleteAsync($"/api/posts/{post.Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        ((FakeMinioService)_factory.Services.GetRequiredService<IMinioService>()).Deleted.Should().Contain(image);
    }

    [Fact]
    public async Task Saved_feed_lists_only_own_saved_posts()
    {
        var (a, _) = await NewUser("saver1");
        var (b, _) = await NewUser("saver2");
        var saved = await (await a.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "kayıtlı" })).ReadAsAsync<PostDto>();
        await a.PostAsJsonAsync("/api/posts", new CreatePostRequest { Content = "kayıtsız" });
        await b.PostAsync($"/api/posts/{saved.Id}/save", null);

        var page = await (await b.GetAsync("/api/posts/saved")).ReadAsAsync<FeedPageDto>();
        page.Items.Should().ContainSingle(p => p.Id == saved.Id && p.IsSaved);
        (await (await a.GetAsync("/api/posts/saved")).ReadAsAsync<FeedPageDto>()).Items.Should().BeEmpty();
        (await _factory.CreateClient().GetAsync("/api/posts/saved")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Friend_request_can_be_declined_and_sent_again_but_not_touched_by_others()
    {
        var (sender, _) = await NewUser("declsender");
        var (receiver, receiverId) = await NewUser("declreceiver");
        var (stranger, _) = await NewUser("declstranger");
        var body = new SendFriendRequestRequest { ReceiverId = receiverId };

        (await sender.PostAsJsonAsync("/api/friends/requests", body)).StatusCode.Should().Be(HttpStatusCode.OK);
        var id = (await receiver.GetFromJsonAsync<List<FriendRequestDto>>("/api/friends/requests?incoming=true"))!.Single().Id;

        (await stranger.DeleteAsync($"/api/friends/requests/{id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await receiver.DeleteAsync($"/api/friends/requests/{id}")).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await sender.PostAsJsonAsync("/api/friends/requests", body)).StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
