"use client";

import React, { createContext, memo, useContext, useMemo, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import type { CheckResult } from "@/lib/notes/store";
import { getMarkdownHeadings, type MarkdownHeading } from "./markdown-outline";

type AstNode = {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  depth?: number;
  children?: AstNode[];
  data?: { hName?: string; hProperties?: Record<string, string> };
};

const LEAVES_AKADA = /^(https?:)?\/\//i;

/**
 * A picture in a note, as the words to put in its place. Notes come from
 * Claude and from files as well as from the reader, and a picture on another
 * site is fetched the moment the note opens: its address can carry whatever
 * the note was told to put there, and the site learns who read it and when.
 * So the note shows a link, and the reader decides.
 */
function pictureAsLink(image: AstNode, insideLink: boolean): AstNode {
  const name = image.alt?.trim();
  const words: AstNode = { type: "text", value: name ? `Picture: ${name}` : "Picture" };
  if (insideLink) return words;
  if (image.type === "imageReference") return { ...image, type: "linkReference", children: [words] };
  return LEAVES_AKADA.test(image.url ?? "") ? { type: "link", url: image.url, children: [words] } : words;
}

function remarkReader(headings: MarkdownHeading[]) {
  return () => (tree: AstNode) => {
    let headingIndex = 0;
    let checkIndex = 0;
    const walk = (node: AstNode, insideLink = false) => {
      if (node.type === "heading" && (node.depth === 2 || node.depth === 3)) {
        const match = headings[headingIndex++];
        if (match) node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: match.id } };
      }

      if (node.type === "blockquote" && node.children?.length) {
        const first = node.children[0];
        const firstText = first.type === "paragraph" ? first.children?.[0] : undefined;
        const match = firstText?.type === "text" && /^\s*\[!([\w-]+)\]\s*/.exec(firstText.value ?? "");
        if (match && firstText) {
          const kind = match[1].toUpperCase();
          firstText.value = (firstText.value ?? "").slice(match[0].length);
          if (!firstText.value) first.children?.shift();
          if (!first.children?.length) node.children.shift();
          const extra: Record<string, string> = kind === "CHECK" ? { "data-check": String(checkIndex++) } : {};
          node.data = { ...node.data, hProperties: { ...node.data?.hProperties, "data-callout": kind, ...extra } };
        }
      }

      if (!node.children) return;
      const linked = insideLink || node.type === "link" || node.type === "linkReference";
      const output: AstNode[] = [];
      for (const child of node.children) {
        if (child.type === "text" && child.value?.includes("==")) {
          const pieces = child.value.split(/(==[^=\n]+==)/g);
          for (const piece of pieces) {
            if (!piece) continue;
            if (piece.startsWith("==") && piece.endsWith("==")) {
              output.push({ type: "mark", data: { hName: "mark" }, children: [{ type: "text", value: piece.slice(2, -2) }] });
            } else output.push({ type: "text", value: piece });
          }
        } else if (child.type === "image" || child.type === "imageReference") {
          output.push(pictureAsLink(child, linked));
        } else {
          walk(child, linked);
          output.push(child);
        }
      }
      node.children = output;
    };
    walk(tree);

    // Wrap each level-two section so its content can collapse together.
    if (!tree.children) return;
    const sections: AstNode[] = [];
    let current: AstNode | undefined;
    for (const child of tree.children) {
      if (child.type === "heading" && child.depth === 2) {
        current = {
          type: "section",
          data: { hName: "section", hProperties: { "data-reader-section": "", "data-section-id": child.data?.hProperties?.id ?? "" } },
          children: [child],
        };
        sections.push(current);
      } else if (current) current.children?.push(child);
      else sections.push(child);
    }
    tree.children = sections;
  };
}

/** Callout kinds, each drawn in one of Akada's pastels. */
export const CALLOUTS: Record<string, { label: string; tone: string }> = {
  DEF: { label: "Definition", tone: "sky" },
  EXAMPLE: { label: "Example", tone: "sage" },
  EXAM: { label: "Exam tip", tone: "butter" },
  TRAP: { label: "Common mistake", tone: "rose" },
  SOURCE: { label: "Source", tone: "lav" },
  CHECK: { label: "Check yourself", tone: "slate" },
  STEPS: { label: "Step by step", tone: "mint" },
  ARGUMENT: { label: "Argument", tone: "mauve" },
  NOTE: { label: "Note", tone: "sky" },
  TIP: { label: "Tip", tone: "sage" },
  WARNING: { label: "Careful", tone: "peach" },
  IMPORTANT: { label: "Important", tone: "clay" },
};

function CheckCallout({ index, children }: { index: number; children: React.ReactNode }) {
  const { checks, onMarkCheck } = useContext(ReaderContext);
  const result = checks[String(index)];
  const [revealed, setRevealed] = useState(false);
  const open = revealed || Boolean(result);
  return (
    <>
      {open ? (
        <div className="md-callout-content">{children}</div>
      ) : (
        <p className="md-check-prompt">Try it in your head first.</p>
      )}
      <div className="md-check-actions">
        {!open ? (
          <button className="md-ghost" type="button" onClick={() => setRevealed(true)}>Show answer</button>
        ) : (
          <>
            <button
              type="button"
              className={`md-ghost ${result === "got" ? "is-picked" : ""}`}
              aria-pressed={result === "got"}
              onClick={() => onMarkCheck(String(index), "got")}
            >
              Got it
            </button>
            <button
              type="button"
              className={`md-ghost ${result === "miss" ? "is-picked is-miss" : ""}`}
              aria-pressed={result === "miss"}
              onClick={() => onMarkCheck(String(index), "miss")}
            >
              Not yet
            </button>
            {!result && (
              <button className="md-ghost md-ghost-quiet" type="button" onClick={() => setRevealed(false)}>Hide</button>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Callout({ kind, checkIndex, children }: { kind: string; checkIndex?: number; children: React.ReactNode }) {
  const info = CALLOUTS[kind] ?? { label: kind.charAt(0) + kind.slice(1).toLowerCase(), tone: "slate" };
  return (
    <aside className="md-callout" data-kind={kind} style={{ ["--c" as string]: `var(--${info.tone})`, ["--ct" as string]: `var(--${info.tone}-tint)` }}>
      <div className="md-callout-head">
        <span className="course-rule" aria-hidden="true" />
        <span className="eyebrow">{info.label}</span>
      </div>
      {kind === "CHECK" && checkIndex !== undefined ? (
        <CheckCallout index={checkIndex}>{children}</CheckCallout>
      ) : (
        <div className="md-callout-content">{children}</div>
      )}
    </aside>
  );
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const code = React.Children.only(children) as React.ReactElement<{ className?: string; children?: React.ReactNode }>;
  const language = /language-([\w+-]+)/.exec(code.props.className ?? "")?.[1];
  const source = String(code.props.children ?? "").replace(/\n$/, "");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* Clipboard can be blocked; the code is still selectable. */
    }
  };
  return (
    <div className="md-code-block">
      <div className="md-code-head">
        <span className="eyebrow">{language ?? "code"}</span>
        <button type="button" className="md-code-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
      </div>
      <SyntaxHighlighter language={language ?? "text"} useInlineStyles={false} PreTag="pre" CodeTag="code">
        {source}
      </SyntaxHighlighter>
    </div>
  );
}

type ReaderContextValue = {
  collapsedSections: Set<string>;
  onToggleSection: (id: string) => void;
  headings: MarkdownHeading[];
  checks: Record<string, CheckResult>;
  onMarkCheck: (id: string, result: CheckResult) => void;
};

const ReaderContext = createContext<ReaderContextValue>({
  collapsedSections: new Set(),
  onToggleSection: () => {},
  headings: [],
  checks: {},
  onMarkCheck: () => {},
});

const readerComponents: Components = {
  section: function Section({ node, children, ...props }) {
    const { collapsedSections, onToggleSection, headings } = useContext(ReaderContext);
    const id = String(node?.properties?.["data-section-id"] ?? "");
    const parts = React.Children.toArray(children);
    const collapsed = collapsedSections.has(id);
    const heading = parts[0];
    return (
      <section {...props} data-reader-section="" data-collapsed={collapsed}>
        {React.isValidElement(heading) ? React.cloneElement(heading as React.ReactElement<{ children?: React.ReactNode }>, {},
          <button className="md-section-toggle" type="button" onClick={() => onToggleSection(id)} aria-expanded={!collapsed} aria-label={`${collapsed ? "Expand" : "Collapse"} ${headings.find((item) => item.id === id)?.text ?? "section"}`}>
            <svg className="md-section-chevron" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            {heading.props.children}
          </button>
        ) : heading}
        <div hidden={collapsed}>{parts.slice(1)}</div>
      </section>
    );
  },
  blockquote({ node, children, ...props }) {
    const kind = node?.properties?.["data-callout"];
    const check = node?.properties?.["data-check"];
    return kind ? (
      <Callout kind={String(kind)} checkIndex={check === undefined ? undefined : Number(check)}>{children}</Callout>
    ) : (
      <blockquote {...props}>{children}</blockquote>
    );
  },
  a({ node, href, children, ...props }) {
    void node;
    const external = LEAVES_AKADA.test(href ?? "");
    return <a href={href} {...props} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{children}</a>;
  },
  pre({ children }) { return <CodeBlock>{children}</CodeBlock>; },
  table({ children, ...props }) { return <div className="md-table-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table {...props}>{children}</table></div>; },
};

const REHYPE_PLUGINS = [rehypeKatex];
const NO_CHECKS: Record<string, CheckResult> = {};
const IGNORE_CHECK = () => {};

/**
 * Memoised: parsing runs the whole remark and rehype pipeline, KaTeX and
 * Prism included, so a parent that re-renders for its own reasons (a scroll
 * frame, the clock) must not make the note be parsed again.
 */
export const MarkdownReader = memo(function MarkdownReader({ markdown, collapsedSections, onToggleSection, checks = NO_CHECKS, onMarkCheck = IGNORE_CHECK }: {
  markdown: string;
  collapsedSections: Set<string>;
  onToggleSection: (id: string) => void;
  checks?: Record<string, CheckResult>;
  onMarkCheck?: (id: string, result: CheckResult) => void;
}) {
  const headings = useMemo(() => getMarkdownHeadings(markdown), [markdown]);
  const plugins = useMemo(() => [remarkGfm, remarkMath, remarkReader(headings)], [headings]);
  const context = useMemo(
    () => ({ collapsedSections, onToggleSection, headings, checks, onMarkCheck }),
    [collapsedSections, onToggleSection, headings, checks, onMarkCheck],
  );

  return (
    <ReaderContext.Provider value={context}>
    <article className="markdown-body">
      <ReactMarkdown
        remarkPlugins={plugins}
        rehypePlugins={REHYPE_PLUGINS}
        components={readerComponents}
      >
        {markdown}
      </ReactMarkdown>
    </article>
    </ReaderContext.Provider>
  );
});
