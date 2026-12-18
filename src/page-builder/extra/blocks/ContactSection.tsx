import { Clock, PhoneCall } from "lucide-react";
import { ContactArtwork } from "../artwork";
import { ContentIcon } from "../icons";
import {
  EmptyState,
  SectionHeader,
  SmartLink,
  actionButtonClass,
  hasSafeHref,
} from "../ui";
import type { ContactChannel, ContactSectionProps } from "../types";

export default function ContactSection({
  id,
  eyebrow,
  title,
  description,
  channels = [],
  hours,
  note,
  buttonLabel,
  buttonHref,
  headingStyle = "sans",
}: ContactSectionProps) {
  const safeChannels: ContactChannel[] = Array.isArray(channels) ? channels : [];
  const showButton = Boolean(buttonLabel && hasSafeHref(buttonHref));

  return (
    <section
      id={id}
      className="relative overflow-hidden rounded-[2rem] border border-tenant-foreground/10 bg-tenant-surface p-6 shadow-sm shadow-tenant-foreground/[0.03] sm:p-8 lg:p-10"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 text-tenant-primary opacity-60"
      >
        <ContactArtwork />
      </div>

      <div className="relative grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div className="space-y-5">
          <SectionHeader
            eyebrow={eyebrow}
            title={title}
            description={description}
            headingStyle={headingStyle}
          />
          {hours ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-tenant-primary px-3 py-1.5 text-xs font-semibold text-tenant-primary-foreground">
              <Clock aria-hidden className="h-4 w-4" />
              <span>{hours}</span>
            </p>
          ) : null}
          {note ? (
            <p className="sf-muted whitespace-pre-line break-words text-sm leading-7">
              {note}
            </p>
          ) : null}
          {showButton ? (
            <SmartLink href={buttonHref} className={actionButtonClass}>
              <PhoneCall aria-hidden className="h-4 w-4" />
              {buttonLabel}
            </SmartLink>
          ) : null}
        </div>

        <address className="not-italic">
          {safeChannels.length === 0 ? (
            <EmptyState>Chưa có kênh liên hệ nào.</EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {safeChannels.map((channel, index) => {
                const href = hasSafeHref(channel.href) ? channel.href : null;
                const valueClass =
                  "whitespace-pre-line break-words text-sm font-semibold leading-6 text-tenant-foreground";

                return (
                  <li
                    key={`${channel.label || "channel"}-${index}`}
                    className="flex gap-3 rounded-2xl border border-tenant-foreground/10 bg-tenant-background/60 p-4"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tenant-primary text-tenant-primary-foreground">
                      <ContentIcon
                        name={channel.icon}
                        className="h-5 w-5"
                      />
                    </span>
                    <div className="min-w-0 space-y-1">
                      {channel.label ? (
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] sf-muted">
                          {channel.label}
                        </p>
                      ) : null}
                      {href ? (
                        <SmartLink
                          href={href}
                          className={`${valueClass} block underline decoration-tenant-foreground/30 underline-offset-4 transition-colors hover:text-tenant-foreground hover:decoration-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2`}
                        >
                          {channel.value}
                        </SmartLink>
                      ) : (
                        <p className={valueClass}>{channel.value}</p>
                      )}
                      {channel.note ? (
                        <p className="sf-muted break-words text-xs leading-5">
                          {channel.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </address>
      </div>
    </section>
  );
}
