import { useTranslation } from 'react-i18next';
import { Coffee, ExternalLink } from 'lucide-react';
import { Layout } from '@/components/layout';
import { PageHero } from '@/components/PageHero';
import { Button } from '@/components/ui/button';
import { ClipReveal, PopIn, RevealText } from '@/components/motion';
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

      {/* Why Support */}
      <section className="py-20 bg-muted/50">
        <div className="container mx-auto px-4">
          <div>
            <RevealText
              as="h2"
              text={t('donate.why_support')}
              className="font-display text-[32px] md:text-[44px] font-semibold mb-12 text-center"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-10">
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
                <ClipReveal key={item.title} delay={index * 0.1}>
                  <div className="h-full border-t border-foreground/15 pt-6">
                    <span className="font-display text-sm font-semibold text-primary-ink" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <h3 className="font-display font-semibold text-xl mt-2 mb-2">{item.title}</h3>
                    <p className="text-muted-foreground">{item.description}</p>
                  </div>
                </ClipReveal>
              ))}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Donate;
