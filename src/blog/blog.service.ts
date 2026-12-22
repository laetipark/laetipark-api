import { BadGatewayException, Injectable } from '@nestjs/common';

const BLEX_ORIGIN = 'https://blex.me';
const CACHE_MS = 15 * 60_000;
const MAX_PAGES = 20;

export interface BlogPost {
  title: string;
  url: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: string;
  readTime: number | null;
}

interface BlexPost {
  title: string;
  href: string;
  summary?: string;
  image?: string;
  date: { iso: string };
  readTime?: number;
}

interface BlexPage {
  page: string;
  profile: { username: string; tabs: { postCount: number } };
  pagination: { page: number; pages: number };
  posts: BlexPost[];
}

function blexUrl(value: unknown, prefix: string): string | null {
  if (typeof value !== 'string') return null;
  const url = URL.parse(value, BLEX_ORIGIN);
  if (!url || url.origin !== BLEX_ORIGIN || url.username || url.password || !url.pathname.startsWith(prefix)) {
    return null;
  }
  return url.href;
}

function toBlogPost(post: BlexPost): BlogPost {
  const url = blexUrl(post.href, '/@laetipark/');
  const title = typeof post.title === 'string' && post.title.trim();
  if (!url || !title || typeof post.date?.iso !== 'string') throw new Error('Invalid BLEX post');

  return {
    title,
    url,
    summary: typeof post.summary === 'string' ? post.summary.trim() : '',
    imageUrl: blexUrl(post.image, '/resources/media/'),
    publishedAt: new Date(post.date.iso).toISOString(),
    readTime:
      typeof post.readTime === 'number' && Number.isInteger(post.readTime) && post.readTime > 0 ? post.readTime : null
  };
}

@Injectable()
export class BlogService {
  private cache?: { posts: BlogPost[]; expiresAt: number };
  private pending?: Promise<BlogPost[]>;

  async getPosts(): Promise<{ posts: BlogPost[] }> {
    if (this.cache && this.cache.expiresAt > Date.now()) return { posts: this.cache.posts };

    this.pending ??= this.loadPosts()
      .then((posts) => {
        this.cache = { posts, expiresAt: Date.now() + CACHE_MS };
        return posts;
      })
      .catch(() => {
        throw new BadGatewayException('블로그 글 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
      })
      .finally(() => {
        this.pending = undefined;
      });
    return { posts: await this.pending };
  }

  private async loadPosts(): Promise<BlogPost[]> {
    const signal = AbortSignal.timeout(10_000);
    const first = await this.fetchPage(1, signal);
    const posts = first.posts.map(toBlogPost);
    const { pages } = first.pagination;
    for (let start = 2; start <= pages; start += 4) {
      const batch = Array.from({ length: Math.min(4, pages - start + 1) }, (_, i) => this.fetchPage(start + i, signal));
      for (const page of await Promise.all(batch)) posts.push(...page.posts.map(toBlogPost));
    }

    if (posts.length !== first.profile.tabs.postCount || new Set(posts.map((post) => post.url)).size !== posts.length) {
      throw new Error('Incomplete BLEX post list');
    }
    return posts;
  }

  private async fetchPage(page: number, signal: AbortSignal): Promise<BlexPage> {
    const response = await fetch(`${BLEX_ORIGIN}/@laetipark/posts?page=${page}`, { signal, redirect: 'error' });
    if (!response.ok) throw new Error('BLEX request failed');

    // BLEX의 공개 글 목록은 각 페이지의 JSON 스크립트에 담겨 있다.
    const html = await response.text();
    const json = html.match(/<script\b[^>]*\bid=["']blex-author-page-data["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
    if (!json) throw new Error('Missing BLEX page data');
    const data = JSON.parse(json) as BlexPage;
    const pages = data.pagination?.pages;
    if (
      data.page !== 'posts' ||
      data.profile?.username !== 'laetipark' ||
      data.pagination?.page !== page ||
      !Number.isInteger(pages) ||
      pages < page ||
      pages > MAX_PAGES ||
      !Array.isArray(data.posts)
    ) {
      throw new Error('Invalid BLEX page data');
    }
    return data;
  }
}
