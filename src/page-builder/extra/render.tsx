import type { ComponentConfig } from "@puckeditor/core";
import StorySection from "./blocks/StorySection";
import TeamSection from "./blocks/TeamSection";
import ContactSection from "./blocks/ContactSection";
import PolicySection from "./blocks/PolicySection";
import TimelineSection from "./blocks/TimelineSection";
import StatsSection from "./blocks/StatsSection";
import TestimonialsSection from "./blocks/TestimonialsSection";
import FaqCategories from "./blocks/FaqCategories";
import type {
  ContactSectionProps,
  FaqCategoriesProps,
  PolicySectionProps,
  StatsSectionProps,
  StorySectionProps,
  TeamSectionProps,
  TestimonialsSectionProps,
  TimelineSectionProps,
} from "./types";

export type ExtraRenderComponents = {
  StorySection: Pick<ComponentConfig<StorySectionProps>, "render">;
  TeamSection: Pick<ComponentConfig<TeamSectionProps>, "render">;
  ContactSection: Pick<ComponentConfig<ContactSectionProps>, "render">;
  PolicySection: Pick<ComponentConfig<PolicySectionProps>, "render">;
  TimelineSection: Pick<ComponentConfig<TimelineSectionProps>, "render">;
  StatsSection: Pick<ComponentConfig<StatsSectionProps>, "render">;
  TestimonialsSection: Pick<
    ComponentConfig<TestimonialsSectionProps>,
    "render"
  >;
  FaqCategories: Pick<ComponentConfig<FaqCategoriesProps>, "render">;
};

export const extraRenderComponents: ExtraRenderComponents = {
  StorySection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      quote,
      signature,
      image,
      imagePosition,
      buttonLabel,
      buttonHref,
      headingStyle,
    }) => (
      <StorySection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        quote={quote}
        signature={signature}
        image={image}
        imagePosition={imagePosition}
        buttonLabel={buttonLabel}
        buttonHref={buttonHref}
        headingStyle={headingStyle}
      />
    ),
  },
  TeamSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      members,
      columns,
      headingStyle,
    }) => (
      <TeamSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        members={members}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  ContactSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      channels,
      hours,
      note,
      buttonLabel,
      buttonHref,
      headingStyle,
    }) => (
      <ContactSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        channels={channels}
        hours={hours}
        note={note}
        buttonLabel={buttonLabel}
        buttonHref={buttonHref}
        headingStyle={headingStyle}
      />
    ),
  },
  PolicySection: {
    render: ({
      id,
      eyebrow,
      title,
      intro,
      updatedLabel,
      showToc,
      sections,
      contactNote,
      contactLabel,
      contactHref,
      headingStyle,
    }) => (
      <PolicySection
        id={id}
        eyebrow={eyebrow}
        title={title}
        intro={intro}
        updatedLabel={updatedLabel}
        showToc={showToc}
        sections={sections}
        contactNote={contactNote}
        contactLabel={contactLabel}
        contactHref={contactHref}
        headingStyle={headingStyle}
      />
    ),
  },
  TimelineSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      layout,
      headingStyle,
    }) => (
      <TimelineSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        layout={layout}
        headingStyle={headingStyle}
      />
    ),
  },
  StatsSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      variant,
      columns,
      headingStyle,
    }) => (
      <StatsSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        variant={variant}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  TestimonialsSection: {
    render: ({
      id,
      eyebrow,
      title,
      description,
      items,
      layout,
      columns,
      headingStyle,
    }) => (
      <TestimonialsSection
        id={id}
        eyebrow={eyebrow}
        title={title}
        description={description}
        items={items}
        layout={layout}
        columns={columns}
        headingStyle={headingStyle}
      />
    ),
  },
  FaqCategories: {
    render: ({ id, title, description, openFirst, categories, headingStyle }) => (
      <FaqCategories
        id={id}
        title={title}
        description={description}
        openFirst={openFirst}
        categories={categories}
        headingStyle={headingStyle}
      />
    ),
  },
};
