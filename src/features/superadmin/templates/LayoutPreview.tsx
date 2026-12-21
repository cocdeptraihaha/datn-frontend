const record = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const label = (v: unknown): string => (typeof v === "string" ? v : "");
export default function LayoutPreview({ data }: { data: unknown }) {
  const rawPages = record(data).pages;
  const pages: Record<string, unknown>[] = Array.isArray(rawPages)
    ? rawPages.map(record)
    : [record(data)];
  return (
    <div className="space-y-3">
      {pages.map((page, i) => {
        const p = record(page.data ?? page),
          blocks = (Array.isArray(p.content) ? p.content : []).map(record);
        return (
          <details key={i} className="rounded-lg border p-3">
            <summary className="cursor-pointer font-medium">
              {label(page.title) || label(page.slug) || "Trang " + (i + 1)} ·
              Xem bố cục
            </summary>
            <p className="text-sm text-slate-500">{label(p.description)}</p>
            <div className="mt-3 space-y-2">
              {blocks.map((b, j) => {
                const props = record(b.props);
                return (
                  <div
                    key={j}
                    className="rounded border bg-slate-50 p-2 text-slate-900 dark:text-slate-900"
                  >
                    <p className="text-xs font-medium">
                      {label(b.type)} · {label(props.title)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {label(props.description ?? b.description)}
                    </p>
                    <p className="text-xs">
                      {label(props.buttonLabel ?? b.buttonLabel)}
                    </p>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
