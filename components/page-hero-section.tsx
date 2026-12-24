export function PageHeroSection({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <section className="pt-10 pb-10 sm:pt-14 sm:pb-12 lg:pt-16 lg:pb-14 bg-gradient-to-b from-muted/35 via-muted/15 to-background border-b border-border/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-start max-w-4xl">
          <h1 className="text-fluid-h1 font-serif font-normal text-foreground mb-3.5 sm:mb-4 text-balance">
            {title}
          </h1>
          {subtitle && (
            <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-[62ch]">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
