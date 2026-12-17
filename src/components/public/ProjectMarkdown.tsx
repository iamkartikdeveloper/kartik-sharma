'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { normalizeMarkdown } from '@/lib/utils/markdown';

export function ProjectMarkdown({ content }: { content: string }) {
  if (!content) return null;
  const clean = normalizeMarkdown(content);

  return (
    <div className="w-full min-w-0 text-slate-700 leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-5 mb-2.5 pb-2 border-b border-slate-200 tracking-tight">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-5 mb-2 tracking-tight">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base sm:text-lg font-bold text-slate-800 mt-4 mb-1.5 tracking-tight">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-sm sm:text-base font-bold text-slate-800 mt-3 mb-1">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-3 break-words">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 mb-3.5">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 mb-3.5">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed break-words">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline font-medium break-all"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-indigo-500 bg-indigo-50/50 pl-4 pr-3 py-2 my-3 rounded-r-xl text-xs sm:text-sm text-slate-700 italic">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-4 border-slate-200" />,
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-100">{children}</thead>,
          th: ({ children }) => (
            <th className="font-bold text-slate-900 px-3 py-2 border-b border-slate-200 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-slate-100 text-slate-700">{children}</td>
          ),
          pre: ({ children }) => (
            <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-xl overflow-x-auto text-xs font-mono my-3 leading-relaxed [&_code]:bg-transparent [&_code]:text-slate-100 [&_code]:p-0 [&_code]:rounded-none">
              {children}
            </pre>
          ),
          code: ({ children }) => (
            <code className="bg-slate-100 text-indigo-700 px-1.5 py-0.5 rounded text-xs font-mono break-all">
              {children}
            </code>
          ),
        }}
      >
        {clean}
      </ReactMarkdown>
    </div>
  );
}
