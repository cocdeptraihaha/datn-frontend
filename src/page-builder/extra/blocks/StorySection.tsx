import Image from "next/image";
import { Quote } from "lucide-react";
import { StoryArtwork } from "../artwork";
import {
  SectionHeader,
  SmartLink,
  actionButtonClass,
  hasSafeHref,
} from "../ui";
import type { StorySectionProps } from "../types";

export default function StorySection({
  id,
  eyebrow,
  title,
  description,
  quote,
  signature,
  image,
  imagePosition = "left",
  buttonLabel,
  buttonHref,
  headingStyle = "sans",
}: StorySectionProps) {
  const imageUrl = image?.media?.url;
  const showButton = Boolean(buttonLabel && hasSafeHref(buttonHref));
  const mediaOrder = imagePosition === "right" ? "lg:order-2" : "lg:order-1";
  const contentOrder = imagePosition === "right" ? "lg:order-1" : "lg:order-2";

  return (
    <section
      id={id}
      className="overflow-hidden rounded-[2rem] border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.03]"
    >
      <div
        className={
          imageUrl
            ? "grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            : "grid"
        }
      >
        <div className={`p-6 sm:p-10 lg:p-12 ${imageUrl ? contentOrder : ""}`}>
          <div className="max-w-xl space-y-5">
            <SectionHeader
              eyebrow={eyebrow}
              title={title}
              description={description}
              headingStyle={headingStyle}
            />
            {quote ? (
              <blockquote className="sf-tint relative rounded-2xl border-l-4 border-tenant-primary px-5 py-4">
                <Quote
                  aria-hidden
                  className="mb-2 h-5 w-5 text-tenant-foreground"
                />
                <p className="whitespace-pre-line break-words text-sm italic leading-7 text-tenant-foreground sm:text-base">
                  {quote}
                </p>
                {signature ? (
                  <footer className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-tenant-foreground">
                    {signature}
                  </footer>
                ) : null}
              </blockquote>
            ) : null}
            {showButton ? (
              <SmartLink href={buttonHref} className={actionButtonClass}>
                {buttonLabel}
              </SmartLink>
            ) : null}
          </div>
        </div>

        <div
          className={`relative min-h-[15rem] overflow-hidden sm:min-h-[19rem] ${
            imageUrl ? mediaOrder : ""
          }`}
        >
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={image?.alt || image?.media?.alt_text || title || ""}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="sf-tint relative flex h-full min-h-[15rem] items-center justify-center overflow-hidden text-tenant-foreground">
              <StoryArtwork />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
