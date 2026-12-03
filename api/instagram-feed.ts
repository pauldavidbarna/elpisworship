import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const response = await fetch('https://feeds.behold.so/WjyyJ4QM1kPwV0kF3UoD');
    const data = await response.json();

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    type Media = { id: string; mediaType: string; sizes?: { medium?: { mediaUrl?: string } } };
    type Post = Media & { permalink: string; children?: Media[] };
    const raw = data as { posts?: Post[] } | Post[];
    const items = Array.isArray(raw) ? raw : (raw.posts ?? []);

    // Every photo, not just the cover: carousels are flattened into their images, each
    // linking back to its post. Video slides are skipped (no reliable still frame).
    const posts = items.flatMap((post) => {
      const media = post.mediaType === 'CAROUSEL_ALBUM' && post.children?.length ? post.children : [post];
      return media
        .filter((m) => m.mediaType === 'IMAGE' && m.sizes?.medium?.mediaUrl)
        .map((m) => ({
          id: m.id,
          postId: post.id,
          imageUrl: m.sizes!.medium!.mediaUrl!,
          permalink: post.permalink,
        }));
    });

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
    return res.status(200).json(posts);
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
}
