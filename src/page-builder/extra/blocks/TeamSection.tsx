import Image from "next/image";
import { ArrowUpRight, Users } from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  SmartLink,
  cardClass,
  hasSafeHref,
  headingFontClass,
} from "../ui";
import type { TeamMember, TeamSectionProps } from "../types";

const columnsClass: Record<string, string> = {
  "2": "sm:grid-cols-2",
  "3": "sm:grid-cols-2 lg:grid-cols-3",
  "4": "sm:grid-cols-2 lg:grid-cols-4",
};

const initialsOf = (name?: string): string => {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase());
  return letters.join("") || "?";
};

export default function TeamSection({
  id,
  eyebrow,
  title,
  description,
  members = [],
  columns = "3",
  headingStyle = "sans",
}: TeamSectionProps) {
  const safeMembers: TeamMember[] = Array.isArray(members) ? members : [];
  const headingClass = headingFontClass(headingStyle);

  return (
    <section id={id} className="space-y-6">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        headingStyle={headingStyle}
      />

      {safeMembers.length === 0 ? (
        <EmptyState>
          <Users aria-hidden className="mx-auto mb-2 h-6 w-6 text-tenant-foreground" />
          Chưa có thành viên nào.
        </EmptyState>
      ) : (
        <ul
          className={`grid grid-cols-1 gap-4 sm:gap-5 ${
            columnsClass[columns] ?? columnsClass["3"]
          }`}
        >
          {safeMembers.map((member, index) => {
            const photoUrl = member.photo?.media?.url;
            const href = hasSafeHref(member.href) ? member.href : null;

            return (
              <li
                key={`${member.name || "member"}-${index}`}
                className={`${cardClass} group flex h-full flex-col overflow-hidden`}
              >
                <div className="sf-tint relative aspect-[4/3] w-full overflow-hidden">
                  {photoUrl ? (
                    <Image
                      src={photoUrl}
                      alt={
                        member.photo?.alt ||
                        member.photo?.media?.alt_text ||
                        member.name ||
                        ""
                      }
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="flex h-full items-center justify-center text-3xl font-bold text-tenant-foreground"
                    >
                      {initialsOf(member.name)}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-5">
                  {member.name ? (
                    <h3
                      className={`break-words text-lg font-bold tracking-tight text-tenant-foreground ${headingClass}`}
                    >
                      {member.name}
                    </h3>
                  ) : null}
                  {member.role ? (
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-tenant-foreground">
                      {member.role}
                    </p>
                  ) : null}
                  {member.bio ? (
                    <p className="sf-muted whitespace-pre-line break-words text-sm leading-6">
                      {member.bio}
                    </p>
                  ) : null}
                  {href ? (
                    <SmartLink
                      href={href}
                      className="mt-auto inline-flex w-fit items-center gap-1 pt-3 text-xs font-semibold text-tenant-foreground underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2"
                    >
                      Xem hồ sơ
                      <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
                    </SmartLink>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
