import { BadGatewayException } from '@nestjs/common';
import { BlogService } from './blog.service';

const post = {
  href: '/@laetipark/first',
  title: ' 첫 글 ',
  summary: '요약',
  image: '/resources/media/images/title/cover.png',
  date: { iso: '2025-02-19T04:39:03.461Z' },
  readTime: 7
};

function pageResponse(overrides: Record<string, unknown> = {}) {
  const data = {
    page: 'posts',
    profile: { username: 'laetipark', tabs: { postCount: 1 } },
    pagination: { page: 1, pages: 1 },
    posts: [post],
    ...overrides
  };
  return new Response(`<script type="application/json" id="blex-author-page-data">${JSON.stringify(data)}</script>`);
}

describe('BlogService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads all public pages in order and normalizes only the fields used by the blog', async () => {
    const profile = { username: 'laetipark', tabs: { postCount: 2 } };
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(pageResponse({ profile, pagination: { page: 1, pages: 2 } }))
      .mockResolvedValueOnce(
        pageResponse({
          profile,
          pagination: { page: 2, pages: 2 },
          posts: [{ href: '/@laetipark/second', title: '다음 글', date: post.date, image: '//example.org/cover.png' }]
        })
      );

    const { posts } = await new BlogService().getPosts();
    expect(posts).toEqual([
      {
        title: '첫 글',
        url: 'https://blex.me/@laetipark/first',
        summary: '요약',
        imageUrl: 'https://blex.me/resources/media/images/title/cover.png',
        publishedAt: post.date.iso,
        readTime: 7
      },
      {
        title: '다음 글',
        url: 'https://blex.me/@laetipark/second',
        summary: '',
        imageUrl: null,
        publishedAt: post.date.iso,
        readTime: null
      }
    ]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://blex.me/@laetipark/posts?page=1',
      'https://blex.me/@laetipark/posts?page=2'
    ]);
    expect(fetchMock.mock.calls[0][1]).toEqual({ signal: expect.any(AbortSignal), redirect: 'error' });
  });

  it('coalesces concurrent requests and refreshes the cache after 15 minutes', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(0);
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async () => pageResponse());
    const service = new BlogService();
    const [first, second] = await Promise.all([service.getPosts(), service.getPosts()]);
    expect(first).toEqual(second);
    now.mockReturnValue(15 * 60_000 - 1);
    await service.getPosts();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now.mockReturnValue(15 * 60_000);
    await service.getPosts();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache partial results and recovers on a subsequent request', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(pageResponse({ pagination: { page: 1, pages: 2 } }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(pageResponse({ posts: [], profile: { username: 'laetipark', tabs: { postCount: 0 } } }));
    const service = new BlogService();
    await expect(service.getPosts()).rejects.toBeInstanceOf(BadGatewayException);
    await expect(service.getPosts()).resolves.toEqual({ posts: [] });
  });

  it.each([
    ['missing data', new Response('<html></html>')],
    ['unexpected author', pageResponse({ profile: { username: 'another', tabs: { postCount: 1 } } })],
    ['unexpected page', pageResponse({ pagination: { page: 2, pages: 2 } })],
    ['excessive pagination', pageResponse({ pagination: { page: 1, pages: 21 } })],
    ['missing post', pageResponse({ posts: [] })],
    ['untrusted link', pageResponse({ posts: [{ ...post, href: 'https://example.org/@laetipark/first' }] })],
    ['invalid date', pageResponse({ posts: [{ ...post, date: { iso: 'invalid' } }] })]
  ])('rejects %s without following any further links', async (_, response) => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response);
    await expect(new BlogService().getPosts()).rejects.toMatchObject({ status: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
