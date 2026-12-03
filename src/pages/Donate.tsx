import { useTranslation } from 'react-i18next';
import { Coffee, ExternalLink } from 'lucide-react';
import { Layout } from '@/components/layout';
import { PageHero } from '@/components/PageHero';
import { Button } from '@/components/ui/button';
import { PopIn, RevealText } from '@/components/motion';
import { usePageMeta } from '@/hooks/usePageMeta';

const Donate = () => {
  usePageMeta('Support Us', 'Support Elpis Worship ministry and help us continue creating music for His glory.');
  const { t } = useTranslation();

  return (
    <Layout>
      <PageHero title={t('donate.title')} subtitle={t('donate.subtitle')} />

      {/* Message & CTA */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl">
            <RevealText
              as="p"
              split={false}
              text={t('donate.message')}
              delay={0.2}
              className="font-display text-2xl md:text-3xl font-semibold leading-snug text-balance mb-10"
            />
            <PopIn delay={0.3}>
              <Button asChild size="lg" className="btn-fill text-base px-8 w-full sm:w-auto">
                <a href="https://buymeacoffee.com/elpisworship" target="_blank" rel="noopener noreferrer">
                  <Coffee className="h-5 w-5" aria-hidden="true" />
                  {t('donate.cta')}
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
            </PopIn>
          </div>
        </div>
      </section>

      {/* Why Support: heading on the left, numbered rows on hairlines on the right */}
      <section className="py-20 md:py-28 border-t border-border">
        <div className="container mx-auto px-4 grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
          <div className="md:sticky md:top-28 md:self-start">
            <RevealText as="h2" text={t('donate.why_support')} className="font-display text-[32px] md:text-[44px] font-semibold leading-tight tracking-tight" />
          </div>
          <ol className="divide-y divide-border border-y border-border">
              {[
                {
                  title: t('donate.support_1_title'),
                  description: t('donate.support_1_desc'),
                },
                {
                  title: t('donate.support_2_title'),
                  description: t('donate.support_2_desc'),
                },
                {
                  title: t('donate.support_3_title'),
                  description: t('donate.support_3_desc'),
                },
              ].map((item, index) => (
              <li key={item.title} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 py-7">
                <span className="font-display text-lg font-semibold text-primary-ink" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="font-display text-xl font-semibold">{item.title}</h3>
                  <p className="mt-1 text-muted-foreground">{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </Layout>
  );
};

export default Donate;
