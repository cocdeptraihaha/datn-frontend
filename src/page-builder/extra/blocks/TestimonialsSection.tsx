import Image from "next/image";
import { MessageSquareQuote } from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  cardClass,
  headingFontClass,
} from "../ui";
import type {
  TestimonialItem,
  TestimonialsSectionProps,
} from "../types";

const columnsClass: Record<string, string> = {
  "1": "grid-cols-1",
  "2": "grid-cols-1 md:grid-cols-2",
  "3": "grid-cols-1 md:grid-cols-3",
};

const initialsOf = (name?: string): string => {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase());
  return letters.join("") || "?";
};

export default function TestimonialsSection({
  id,
  eyebrow,
  title,
  description,
  items = [],
  layout = "grid",
  columns = "3",
  headingStyle = "sans",
}: TestimonialsSectionProps) {
  const safeItems: TestimonialItem[] = Array.isArray(items) ? items : [];
  const headingClass = headingFontClass(headingStyle);
  const gridClass = columnsClass[columns] ?? columnsClass["3"];

  return (
    <section id={id} className="space-y-6">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        headingStyle={headingStyle}
      />

      {safeItems.length === 0 ? (
        <EmptyState>
          <MessageSquareQuote
            aria-hidden
            className="mx-auto mb-2 h-6 w-6 text-tenant-foreground"
          />
          Chưa có chia sẻ nào từ khách hàng.
        </EmptyState>
      ) : (
        <ul className={`grid grid-cols-1 gap-4 sm:gap-5 ${gridClass}`}>
          {safeItems.map((item, index) => {
            const avatarUrl = item.avatar?.media?.url;
            const featured =
              layout === "featured" && index === 0 && columns !== "1";
            const featuredClass =
              featured && columns === "3"
                ? "md:col-span-2"
                : featured
                  ? "md:col-span-2"
                  : "";

            return (
              <li
                key={`${item.author || "testimonial"}-${index}`}
                className={`${cardClass} ${featuredClass} p-5 sm:p-6`}
              >
                <figure className="flex h-full flex-col gap-4">
                  <MessageSquareQuote
                    aria-hidden
                    className="h-6 w-6 shrink-0 text-tenant-foreground"
                  />
                  <blockquote
                    className={`flex-1 whitespace-pre-line break-words leading-7 text-tenant-foreground ${
                      featured
                        ? `text-lg sm:text-xl ${headingClass}`
                        : "text-sm sm:text-base"
                    }`}
                  >
                    {item.quote}
                  </blockquote>
                  <figcaption className="flex items-center gap-3 border-t border-tenant-foreground/10 pt-4">
                    {avatarUrl ? (
                      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-tenant-foreground/10 bg-tenant-background">
                        <Image
                          src={avatarUrl}
                          alt={
                            item.avatar?.alt ||
                            item.avatar?.media?.alt_text ||
                            item.author ||
                            ""
                          }
                          fill
                          unoptimized
                          sizes="44px"
                          className="object-cover"
                        />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tenant-primary text-xs font-bold text-tenant-primary-foreground"
                      >
                        {initialsOf(item.author)}
                      </span>
                    )}
                    <div className="min-w-0">
                      {item.author ? (
                        <p className="truncate text-sm font-bold text-tenant-foreground">
                          {item.author}
                        </p>
                      ) : null}
                      {item.role ? (
                        <p className="sf-muted truncate text-xs">{item.role}</p>
                      ) : null}
                    </div>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
