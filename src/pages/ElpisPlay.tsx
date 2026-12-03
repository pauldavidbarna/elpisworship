import { useState, useEffect } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useTranslation } from 'react-i18next';
import { Play, X, ExternalLink, Youtube, RefreshCw } from 'lucide-react';
import { Layout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { fetchCached } from '@/lib/apiCache';
import { trackEvent } from '@/hooks/useAnalytics';
import { ClipReveal, PopIn, RevealText } from '@/components/motion';

const PLAYLIST_ID = 'PLRX8hHCncTbi-bPiUtoCDGgTW5i-a_2IN';

interface YTVideo {
  videoId: string;
  title: string;
  thumbnail: string;
}

function fetchPlaylistVideos(): Promise<YTVideo[]> {
  return fetchCached<YTVideo[]>('/api/youtube-playlist');
}

const ElpisPlay = () => {
  usePageMeta('Elpis Play', 'Watch and listen to Elpis Worship music — worship sessions, live recordings and more.');
  const { t } = useTranslation();

  const [videos, setVideos] = useState<YTVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<YTVideo | null>(null);
  const closeVideo = () => setActiveVideo(null);
  const videoModalRef = useFocusTrap(activeVideo ? closeVideo : undefined);

  useEffect(() => {
    fetchPlaylistVideos()
      .then((v) => { setVideos(v); if (v.length === 0) setError(t('play.no_videos')); })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      {/* Hero */}
      <section className="py-14 md:py-20 hero-gradient text-white text-center">
        <div className="container mx-auto px-4">
          <PopIn trigger="mount" className="mb-4">
            <Play className="h-14 w-14 text-primary-ink" />
          </PopIn>
          <RevealText
            as="h1"
            trigger="mount"
            text={t('play.title')}
            delay={0.15}
            className="font-display text-[42px] md:text-[62px] font-bold mb-4"
          />
          <RevealText
            as="p"
            split={false}
            trigger="mount"
            text={t('play.description')}
            delay={0.45}
            className="text-white/70 text-lg max-w-xl mx-auto mb-6"
          />
          <PopIn trigger="mount" delay={0.8}>
            <Button asChild className="btn-fill [--btn-fill:hsl(var(--primary))] bg-white text-black hover:bg-white hover:text-white transition-colors duration-300">
              <a href="https://www.youtube.com/@ElpisWorship" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> {t('play.open_youtube')}
              </a>
            </Button>
          </PopIn>
        </div>
      </section>

      {/* Videos Grid */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          {loading ? (
            // Same grid and card size as the loaded videos, so nothing moves when they arrive.
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label={t('play.title')}>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="aspect-video rounded-2xl bg-muted animate-pulse motion-reduce:animate-none" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-24 gap-6 text-center">
              <Youtube className="h-14 w-14 text-muted-foreground/30" />
              <div>
                <p className="text-lg font-semibold mb-1">{t('play.error_title')}</p>
                <p className="text-muted-foreground text-sm max-w-xs mx-auto">{t('play.error_message')}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                  <RefreshCw className="h-4 w-4 mr-2" />{t('play.retry')}
                </Button>
                <Button asChild size="sm">
                  <a href="https://www.youtube.com/@ElpisWorship" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />{t('play.open_youtube')}
                  </a>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {videos.map((video, index) => (
                <ClipReveal key={video.videoId} delay={(index % 3) * 0.08}>
                  {/* Thumbnail-led card: title over the frame, play button always visible (pattern from 21st.dev "Video Thumbnail Player") */}
                  <button
                    type="button"
                    onClick={() => { setActiveVideo(video); trackEvent('video_play', { video_title: video.title, video_id: video.videoId }); }}
                    aria-label={`${t('play.title')}: ${video.title}`}
                    className="group relative block w-full aspect-video overflow-hidden rounded-2xl bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <img src={video.thumbnail} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-90 transition-opacity duration-200 group-hover:opacity-100" aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
                      <span className="min-w-0 font-semibold text-sm leading-snug line-clamp-2">{video.title.replace(/\s*[-–]\s*Elpis Worship.*$/i, '')}</span>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 ease-out group-hover:scale-110" aria-hidden="true">
                        <Play className="h-4 w-4 fill-current ml-0.5" />
                      </span>
                    </span>
                  </button>
                </ClipReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Video Modal */}
      {activeVideo && (
        <div
          ref={videoModalRef}
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={closeVideo}
        >
          <button
            className="absolute top-4 right-4 text-white/80 hover:text-white"
            onClick={closeVideo}
          >
            <X className="h-8 w-8" />
          </button>
          <div
            className="w-full max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="aspect-video">
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.videoId}?autoplay=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full rounded-lg"
              />
            </div>
            <p className="text-white mt-3 font-medium text-center">{activeVideo.title}</p>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default ElpisPlay;
