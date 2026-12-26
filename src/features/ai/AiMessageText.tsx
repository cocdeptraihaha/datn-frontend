/**
 * Render AI chat text only as text nodes, with paragraph spacing and
 * numbered/bulleted lists. This intentionally is NOT a Markdown or HTML
 * renderer: links, tags, code and formatting markers stay literal text.
 */
type Paragraph = { kind: "paragraph"; lines: string[] };
type List = { kind: "ordered" | "unordered"; items: { text: string; number?: number }[] };
type TextBlock = Paragraph | List;

function textBlocks(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let current: TextBlock | undefined;

  for (const rawLine of text.replace(/\r\n?|\u2028|\u2029/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      current = undefined;
      continue;
    }
    const numbered = /^(\d{1,3})[.)]\s+(.+)$/.exec(line);
    const bullet = /^[-\u2022*]\s+(.+)$/.exec(line);
    if (numbered || bullet) {
      const kind = numbered ? "ordered" : "unordered";
      if (!current || current.kind !== kind) {
        current = { kind, items: [] };
        blocks.push(current);
      }
      const item = numbered
        ? { number: Number(numbered[1]), text: numbered[2] }
        : { text: bullet![1] };
      current.items.push(item);
      continue;
    }

    // A deliberately indented continuation belongs to its list item.
    if (current && current.kind !== "paragraph" && /^\s{2,}\S/.test(rawLine)) {
      const item = current.items.at(-1);
      if (item) item.text += "\n" + line;
      continue;
    }
    if (!current || current.kind !== "paragraph") {
      current = { kind: "paragraph", lines: [] };
      blocks.push(current);
    }
    current.lines.push(line);
  }
  return blocks;
}

export default function AiMessageText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`min-w-0 max-w-full space-y-2 [overflow-wrap:anywhere] ${className}`} data-testid="ai-message-text">
      {textBlocks(text).map((block, index) => {
        if (block.kind === "paragraph") {
          return <p key={index} className="whitespace-pre-wrap break-words">{block.lines.join("\n")}</p>;
        }
        if (block.kind === "ordered") {
          return (
            <ol key={index} start={block.items[0]?.number} className="list-outside list-decimal space-y-1 pl-5">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} value={item.number} className="min-w-0 whitespace-pre-wrap break-words">
                  {item.text}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <ul key={index} className="list-outside list-disc space-y-1 pl-5">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="min-w-0 whitespace-pre-wrap break-words">
                {item.text}
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}
