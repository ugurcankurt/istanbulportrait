export function PageHeroSection({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-muted/20 border-b border-border/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-start max-w-4xl">
          <h1 className="text-fluid-h1 font-serif font-normal text-foreground mb-3.5 sm:mb-4 text-balance">
            {title}
          </h1>
          <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-[65ch]">
            {subtitle}
          </p>
        </div>
      </div>
    </section>
  );
}
