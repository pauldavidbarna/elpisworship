import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useLenis } from '@/components/motion';
import { cn } from '@/lib/utils';

const BackToTop = () => {
  const [visible, setVisible] = useState(false);
  const lenis = useLenis();

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Smooth glide up, or an instant jump for people who asked their phone to reduce motion.
  const scrollToTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenis) lenis.scrollTo(0, { immediate: reduce });
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      // Hidden near the top: out of the tab order and the accessibility tree too, not just transparent.
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        // 44px: the smallest comfortable tap target. Clears the iPhone home indicator in the installed app.
        'fixed right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg sm:right-6',
        'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))]',
        'transition-[opacity,transform] duration-200 ease-out active:scale-[0.94] motion-reduce:transition-opacity',
        visible ? 'opacity-100 translate-y-0' : 'pointer-events-none translate-y-2 opacity-0 motion-reduce:translate-y-0',
      )}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
};

export default BackToTop;
