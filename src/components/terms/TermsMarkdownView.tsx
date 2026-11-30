import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-neutral-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs text-neutral-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export function TermsMarkdownView({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  function flushList(keyBase: number) {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`list-${keyBase}`} className="my-3 list-disc space-y-1.5 pl-5 text-sm text-neutral-700">
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith("- ")) {
      listItems.push(line.slice(2));
      return;
    }

    flushList(idx);

    if (line === "---") {
      blocks.push(<hr key={`hr-${idx}`} className="my-5 border-neutral-200" />);
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={`h1-${idx}`} className="font-display text-lg font-bold text-neutral-900 sm:text-xl">
          {renderInline(line.slice(2))}
        </h1>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={`h2-${idx}`} className="mt-5 mb-2 font-display text-sm font-bold text-neutral-900">
          {renderInline(line.slice(3))}
        </h2>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="my-2 text-sm leading-relaxed text-neutral-700">
          {renderInline(line)}
        </p>
      );
    }
  });

  flushList(lines.length);

  return <div className="max-w-none">{blocks}</div>;
}
