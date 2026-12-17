import type { MediaValue } from "@/page-builder/types";

export type HeadingStyle = "sans" | "serif";

export type StorySectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  quote?: string;
  signature?: string;
  image?: MediaValue | null;
  imagePosition?: "left" | "right";
  buttonLabel?: string;
  buttonHref?: string;
  headingStyle?: HeadingStyle;
};

export type TeamMember = {
  name: string;
  role: string;
  bio: string;
  photo: MediaValue | null;
  href: string;
};

export type TeamSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  members: TeamMember[];
  columns?: "2" | "3" | "4";
  headingStyle?: HeadingStyle;
};

export type ContactChannel = {
  icon: string;
  label: string;
  value: string;
  href: string;
  note: string;
};

export type ContactSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  channels: ContactChannel[];
  hours?: string;
  note?: string;
  buttonLabel?: string;
  buttonHref?: string;
  headingStyle?: HeadingStyle;
};

export type PolicySectionItem = {
  heading: string;
  body: string;
};

export type PolicySectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  intro?: string;
  updatedLabel?: string;
  showToc?: boolean;
  sections: PolicySectionItem[];
  contactNote?: string;
  contactLabel?: string;
  contactHref?: string;
  headingStyle?: HeadingStyle;
};

export type TimelineItem = {
  period: string;
  title: string;
  description: string;
  image: MediaValue | null;
};

export type TimelineSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  items: TimelineItem[];
  layout?: "vertical" | "alternating";
  headingStyle?: HeadingStyle;
};

export type StatItem = {
  icon: string;
  value: string;
  label: string;
  note: string;
};

export type StatsSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  items: StatItem[];
  variant?: "cards" | "inline" | "tinted";
  columns?: "2" | "3" | "4";
  headingStyle?: HeadingStyle;
};

export type TestimonialItem = {
  quote: string;
  author: string;
  role: string;
  avatar: MediaValue | null;
};

export type TestimonialsSectionProps = {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  items: TestimonialItem[];
  layout?: "grid" | "featured";
  columns?: "1" | "2" | "3";
  headingStyle?: HeadingStyle;
};

export type FaqEntry = {
  question: string;
  answer: string;
};

export type FaqCategory = {
  name: string;
  items: FaqEntry[];
};

export type FaqCategoriesProps = {
  id?: string;
  title?: string;
  description?: string;
  openFirst?: boolean;
  categories: FaqCategory[];
  headingStyle?: HeadingStyle;
};

export type ExtraProps = {
  StorySection: StorySectionProps;
  TeamSection: TeamSectionProps;
  ContactSection: ContactSectionProps;
  PolicySection: PolicySectionProps;
  TimelineSection: TimelineSectionProps;
  StatsSection: StatsSectionProps;
  TestimonialsSection: TestimonialsSectionProps;
  FaqCategories: FaqCategoriesProps;
};

export type ExtraBlockName = keyof ExtraProps;

export const extraBlockNames: ExtraBlockName[] = [
  "StorySection",
  "TeamSection",
  "ContactSection",
  "PolicySection",
  "TimelineSection",
  "StatsSection",
  "TestimonialsSection",
  "FaqCategories",
];
