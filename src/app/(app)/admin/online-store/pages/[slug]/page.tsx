import PageEditor from "@/page-builder/editor/PageEditor";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return <PageEditor key={slug} slug={slug} />;
}
