import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { RevealText } from "@/components/motion";

// A plain, calm 404 inside the normal page frame: the number set large in solid ink,
// what went wrong, and the way back. No floating or looping motion.
const NotFound = () => {
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <Layout>
      <section className="container mx-auto px-4 py-20 md:py-32">
        <p className="font-display text-[96px] md:text-[160px] font-bold leading-none tracking-tight text-primary-ink select-none" aria-hidden="true">
          404
        </p>
        <RevealText
          as="h1"
          trigger="mount"
          text={t('not_found.title')}
          className="mt-6 font-display text-3xl md:text-5xl font-bold tracking-tight"
        />
        <p className="mt-4 max-w-xl text-lg text-muted-foreground break-words">
          <code className="font-mono text-base text-foreground bg-muted px-2 py-0.5 rounded-md">{location.pathname}</code>{' '}
          {t('not_found.message')}
        </p>
        <Button asChild size="lg" className="mt-10">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('not_found.back_home')}
          </Link>
        </Button>
      </section>
    </Layout>
  );
};

export default NotFound;
