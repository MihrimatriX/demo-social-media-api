using DemoSocialMedia.Api.Extensions;
using DemoSocialMedia.Application.Posts.Commands;
using DemoSocialMedia.Application.Posts.DTOs;
using DemoSocialMedia.Application.Posts.Queries;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DemoSocialMedia.Api.Controllers;

[Authorize]
public class PostsController : BaseController
{
    private readonly IMediator _mediator;
    public PostsController(IMediator mediator) => _mediator = mediator;

    // Feed ve detay anonim okunabilir; oturum varsa IsLiked/IsSaved doldurulur.
    // Sonraki sayfa için yanıttaki nextCursor değerini ?cursor= ile geri gönderin.
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<FeedPageDto>> GetFeed([FromQuery] string? cursor, [FromQuery] int limit = GetFeedQuery.DefaultLimit)
        => await _mediator.Send(new GetFeedQuery(User.GetUserId(), cursor, limit));

    // Oturumdaki kullanıcının kaydettikleri; sayfalama akışla aynı.
    [HttpGet("saved")]
    public async Task<ActionResult<FeedPageDto>> GetSaved([FromQuery] string? cursor, [FromQuery] int limit = GetFeedQuery.DefaultLimit)
        => await _mediator.Send(new GetFeedQuery(CurrentUserId, cursor, limit, SavedOnly: true));

    [AllowAnonymous]
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PostDto>> GetPostDetail(Guid id)
    {
        var result = await _mediator.Send(new GetPostDetailQuery(id, User.GetUserId()));
        return result == null ? NotFound() : result;
    }

    [HttpPost]
    public async Task<ActionResult<PostDto>> CreatePost(CreatePostRequest request)
        => await _mediator.Send(new CreatePostCommand(CurrentUserId, request.Content, request.ImageUrl));

    // Sadece sahibi silebilir; yorum, beğeni ve kayıtlar da silinir.
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeletePost(Guid id)
    {
        await _mediator.Send(new DeletePostCommand(id, CurrentUserId));
        return NoContent();
    }

    [HttpPost("{id:guid}/comments")]
    public async Task<ActionResult<CommentDto>> CreateComment(Guid id, CreateCommentRequest request)
        => await _mediator.Send(new CreateCommentCommand(id, CurrentUserId, request.Content));

    [HttpPost("{id:guid}/like")]
    public async Task<IActionResult> ToggleLike(Guid id)
        => Ok(new { liked = await _mediator.Send(new ToggleLikeCommand(id, CurrentUserId)) });

    [HttpPost("{id:guid}/save")]
    public async Task<IActionResult> ToggleSave(Guid id)
        => Ok(new { saved = await _mediator.Send(new ToggleSaveCommand(id, CurrentUserId)) });
}
