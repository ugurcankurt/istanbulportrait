"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

interface FAQSectionProps {
  header?: React.ReactNode;
  dynamicFaqs?: FAQItem[] | null;
}

export function FAQSection({ header, dynamicFaqs }: FAQSectionProps) {
  if (!dynamicFaqs || dynamicFaqs.length === 0) {
    return null; // Return nothing if no dynamic FAQs are configured yet
  }

  return (
    <section className="py-14 sm:py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {header}

        <div className="mx-auto">
          <Accordion className="w-full bg-card border border-border/70 rounded-2xl shadow-[var(--shadow-sm)] overflow-hidden">
            {dynamicFaqs.map((faq, idx) => (
              <AccordionItem key={faq.id} value={faq.id}>
                <AccordionTrigger className="text-left hover:text-primary transition-colors py-4 sm:py-5 px-5 sm:px-6">
                  <span className="flex items-baseline gap-3 text-left">
                    <span
                      aria-hidden="true"
                      className="text-xs font-medium text-muted-foreground/70 tabular-nums shrink-0"
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="font-serif font-normal text-base sm:text-lg lg:text-xl text-foreground tracking-tight">
                      {faq.question}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-base leading-relaxed max-w-3xl px-5 sm:px-6 pb-5 sm:pb-6">
                  <p>{faq.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
