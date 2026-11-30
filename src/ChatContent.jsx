import React from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

export default function ChatContent({ children }) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[
        [
          rehypeKatex,
          {
            strict: "ignore",
            throwOnError: false,
            trust: false,
            maxExpand: 200,
            maxSize: 20,
          },
        ],
      ]}
      components={{
        a: ({ node, ...props }) => (
          <a {...props} target="_blank" rel="noopener noreferrer" />
        ),
        // Do not let a provider or uploaded source trigger remote tracking images.
        img: ({ alt }) => <span>[Image omitted{alt ? `: ${alt}` : ""}]</span>,
      }}
    >
      {children}
    </Markdown>
  );
}
