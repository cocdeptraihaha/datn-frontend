"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import BannerContent from "./BannerContent";
import type { CampaignBannerProps } from "@/page-builder/types";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }

  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function CampaignBanner({
  layout = "inline",
  align = "left",
  ratio = "auto",
  slides = [],
}: CampaignBannerProps) {
  const safeSlides = useMemo(
    () =>
      Array.isArray(slides)
        ? slides.filter((slide) => slide && typeof slide === "object")
        : [],
    [slides],
  );
  const count = safeSlides.length;
  const multi = count > 1;
  const [active, setActive] = useState(0);
  const containerRef = useRef<HTMLElement>(null);
  const reduceMotion = prefersReducedMotion();

  const goTo = useCallback(
    (index: number) => {
      if (index < 0) {
        setActive(count - 1);
      } else if (index >= count) {
        setActive(0);
      } else {
        setActive(index);
      }
    },
    [count],
  );

  useEffect(() => {
    if (active >= count) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(Math.max(0, count - 1));
    }
  }, [active, count]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!multi) {
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(active - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(active + 1);
    }
  };

  if (count === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-tenant-foreground/10 bg-tenant-background px-4 py-8 text-center text-sm text-tenant-foreground/80">
        Banner chiến dịch chưa có slide nào.
      </div>
    );
  }

  return (
    <section
      ref={containerRef}
      aria-roledescription="carousel"
      aria-label="Chiến dịch khuyến mãi"
      className="relative rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="overflow-hidden">
        <div
          className={`flex ${reduceMotion ? "" : "transition-transform duration-300 ease-out"}`}
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {safeSlides.map((slide, index) => (
            <div
              key={slide.id || index}
              className="w-full flex-shrink-0"
              aria-hidden={index !== active}
              inert={index !== active ? true : undefined}
              tabIndex={index !== active ? -1 : undefined}
            >
              <BannerContent
                slide={slide}
                layout={layout === "hero" ? "hero" : "inline"}
                align={align}
                ratio={ratio}
              />
            </div>
          ))}
        </div>
      </div>

      {multi ? (
        <>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              aria-label="Slide trước"
              className="rounded-full bg-tenant-surface p-2 text-tenant-foreground shadow-sm ring-1 ring-tenant-foreground/10 transition hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex gap-1.5" role="tablist" aria-label="Điều hướng slide">
              {safeSlides.map((slide, index) => (
                <button
                  key={slide.id || index}
                  type="button"
                  role="tab"
                  aria-selected={index === active}
                  aria-label={`Chuyển đến slide ${index + 1}`}
                  onClick={() => goTo(index)}
                  className={`h-2 w-2 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface ${
                    index === active ? "bg-tenant-primary w-4" : "bg-tenant-foreground/20 hover:bg-tenant-foreground/40"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              aria-label="Slide tiếp theo"
              className="rounded-full bg-tenant-surface p-2 text-tenant-foreground shadow-sm ring-1 ring-tenant-foreground/10 transition hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="sr-only" aria-live="polite">
            Slide {active + 1} trên {count}
          </div>
        </>
      ) : null}
    </section>
  );
}
