import type { ReactNode } from 'react';
import { RevealText } from '@/components/motion';

// The opening of every inner page: a large left-aligned title on the page itself,
// on the same 1140px edge as the header and the content below, closed by a hairline.
export function PageHero({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <section className="border-b border-border">
      <div className="container mx-auto px-4 pt-14 pb-10 md:pt-24 md:pb-16">
        <RevealText
          as="h1"
          trigger="mount"
          text={title}
          className="font-display text-[44px] md:text-[72px] font-bold leading-[1.05] tracking-tight max-w-4xl break-words"
        />
        {subtitle && (
          <RevealText
            as="p"
            split={false}
            trigger="mount"
            text={subtitle}
            delay={0.2}
            className="mt-5 text-lg md:text-xl text-muted-foreground max-w-2xl"
          />
        )}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
