export function PageHeroSection({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <section className="py-10 sm:py-14 lg:py-20 bg-gradient-to-b from-primary/[0.04] via-muted/20 to-background border-b border-border/40">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-start max-w-4xl">
          <h1 className="text-fluid-h1 font-serif font-light mb-4 sm:mb-5 text-balance">
            {title}
          </h1>
          <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        </div>
      </div>
    </section>
  );
}
