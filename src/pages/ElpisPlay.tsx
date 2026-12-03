import { useState, useEffect } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useTranslation } from 'react-i18next';
import { X, ExternalLink, Youtube, RefreshCw } from 'lucide-react';
import { Layout } from '@/components/layout';
import { PageHero } from '@/components/PageHero';
import { Button } from '@/components/ui/button';
import { fetchCached } from '@/lib/apiCache';
import { trackEvent } from '@/hooks/useAnalytics';
import { ClipReveal } from '@/components/motion';
import { VideoCard, type YTVideo } from '@/components/VideoCard';
import { useSearchParams } from 'react-router-dom';


function fetchPlaylistVideos(): Promise<YTVideo[]> {
  return fetchCached<YTVideo[]>('/api/youtube-playlist');
}

const ElpisPlay = () => {
  usePageMeta('Elpis Play', 'Watch and listen to Elpis Worship music — worship sessions, live recordings and more.');
  const { t } = useTranslation();

  const [videos, setVideos] = useState<YTVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeVideo, setActiveVideo] = useState<YTVideo | null>(null);
  const closeVideo = () => setActiveVideo(null);
  const videoModalRef = useFocusTrap(activeVideo ? closeVideo : undefined);

  // /play?v=<id> (from the home page) opens that video straight away. Read once, on arrival.
  const [searchParams] = useSearchParams();
  const [wantedId] = useState(() => searchParams.get('v'));

  useEffect(() => {
    fetchPlaylistVideos()
      .then((v) => {
        setVideos(v);
        if (v.length === 0) setError(true);
        const match = wantedId ? v.find((x) => x.videoId === wantedId) : undefined;
        if (match) setActiveVideo(match);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [wantedId]);

  return (
    <Layout>
      <PageHero title={t('play.title')} subtitle={t('play.description')}>
        <Button asChild size="lg">
          <a href="https://www.youtube.com/@ElpisWorship" target="_blank" rel="noopener noreferrer">
            {t('play.open_youtube')}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </Button>
      </PageHero>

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
                  <VideoCard
                    video={video}
                    label={t('play.title')}
                    onPlay={() => { setActiveVideo(video); trackEvent('video_play', { video_title: video.title, video_id: video.videoId }); }}
                  />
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
