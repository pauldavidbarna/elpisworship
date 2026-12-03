import { Play } from 'lucide-react';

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

// Thumbnail-led card: the frame is the card, title and an always-visible play button on a
// bottom scrim (pattern from 21st.dev "Video Thumbnail Player"). Used on Play and the home page.
export function VideoCard({ video, label, onPlay }: { video: YTVideo; label: string; onPlay: () => void }) {
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`${label}: ${video.title}`}
      className="group relative block w-full aspect-video overflow-hidden rounded-2xl bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <img src={video.thumbnail} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-90 transition-opacity duration-200 group-hover:opacity-100" aria-hidden="true" />
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
        <span className="min-w-0 font-semibold text-sm leading-snug line-clamp-2">{shortVideoTitle(video.title)}</span>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 ease-out group-hover:scale-110" aria-hidden="true">
          <Play className="h-4 w-4 fill-current ml-0.5" />
        </span>
      </span>
    </button>
  );
}
