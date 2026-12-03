// YouTube video data shared by the Play page and the home page.

export interface YTVideo {
  videoId: string;
  title: string;
  thumbnail: string;
  publishedAt?: string;
}

// Newest first by YouTube publish date; videos without a date keep their playlist order at the end.
export const newestFirst = (videos: YTVideo[]) =>
  [...videos].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

// Video titles all end in " - Elpis Worship"; on our own site that's noise.
export const shortVideoTitle = (title: string) => title.replace(/\s*[-–]\s*Elpis Worship.*$/i, '');
