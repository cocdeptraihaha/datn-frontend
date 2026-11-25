import PageEditorLoader from "./PageEditorLoader";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return <PageEditorLoader key={slug} slug={slug} />;
}
