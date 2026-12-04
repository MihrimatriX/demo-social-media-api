using System.Net;
using System.Net.Http.Json;
using DemoSocialMedia.Application.Auth.Commands;
using DemoSocialMedia.Application.Posts.DTOs;
using DemoSocialMedia.Domain.Entities;
using DemoSocialMedia.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.Extensions.DependencyInjection;

namespace DemoSocialMedia.Api.Tests;

public class FeedPaginationIntegrationTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;
    public FeedPaginationIntegrationTests(TestAppFactory factory) => _factory = factory;

    [Fact]
    public async Task Cursor_pages_through_whole_feed_without_duplicates_even_with_equal_timestamps()
    {
        var client = _factory.CreateClient();
        var regReq = TestJson.NewRegisterRequest("pager@test.local", "pager");
        var reg = await (await client.PostAsJsonAsync("/api/auth/register", regReq)).ReadAsAsync<RegisterUserResult>();

        // 7 gönderi, hepsi aynı CreatedAt: sıralama ve imleç Id ile ayrışmak zorunda.
        var sameInstant = new DateTime(2030, 1, 1, 12, 0, 0, DateTimeKind.Utc);
        var ids = Enumerable.Range(0, 7).Select(_ => Guid.NewGuid()).ToList();
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Posts.AddRange(ids.Select(id => new Post { Id = id, UserId = reg.UserId, Content = $"post {id}", CreatedAt = sameInstant }));
            await db.SaveChangesAsync();
        }

        var seen = new List<Guid>();
        string? cursor = null;
        var pages = 0;
        do
        {
            var url = "/api/posts?limit=3" + (cursor is null ? "" : $"&cursor={cursor}");
            var page = await (await client.GetAsync(url)).ReadAsAsync<FeedPageDto>();
            page.Items.Count.Should().BeLessThanOrEqualTo(3);
            seen.AddRange(page.Items.Select(p => p.Id));
            cursor = page.NextCursor;
            (++pages).Should().BeLessThan(100);
        } while (cursor is not null);

        seen.Should().OnlyHaveUniqueItems();
        seen.Should().Contain(ids);
        // 2030 tarihli gönderiler feed'in en üstünde, art arda gelir.
        seen.Take(7).Should().BeEquivalentTo(ids);
    }

    [Fact]
    public async Task Invalid_cursor_returns_400_and_limit_is_clamped()
    {
        var client = _factory.CreateClient();
        (await client.GetAsync("/api/posts?cursor=not-a-cursor")).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var page = await (await client.GetAsync("/api/posts?limit=1000")).ReadAsAsync<FeedPageDto>();
        page.Items.Count.Should().BeLessThanOrEqualTo(50);
    }
}
