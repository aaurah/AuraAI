import React from 'react';

export function SimpleMarkdown({ content }: { content: string }) {
  if (!content) return null;

  // Extremely basic markdown parser just for code blocks and bold
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-4 text-sm leading-relaxed text-foreground/90">
      {segments.map((segment, i) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const lines = segment.split('\n');
          const lang = lines[0].replace('```', '').trim() || 'text';
          const code = lines.slice(1, -1).join('\n');
          
          return (
            <div key={i} className="my-4 overflow-hidden rounded-md border bg-zinc-950">
              <div className="flex items-center justify-between bg-zinc-900 px-4 py-1.5 text-xs text-zinc-400">
                <span>{lang}</span>
              </div>
              <div className="overflow-x-auto p-4">
                <pre>
                  <code className="text-[13px] text-zinc-50 font-mono">{code}</code>
                </pre>
              </div>
            </div>
          );
        }

        // Parse paragraphs, bold, and code inline
        const paragraphs = segment.split('\n\n').filter(Boolean);
        
        return paragraphs.map((p, pIdx) => {
          let html = p
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/`(.*?)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-[13px] font-mono">$1</code>')
            .replace(/\n/g, '<br/>');
            
          return <p key={`${i}-${pIdx}`} dangerouslySetInnerHTML={{ __html: html }} />;
        });
      })}
    </div>
  );
}
