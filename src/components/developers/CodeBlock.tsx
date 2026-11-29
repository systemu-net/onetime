// A code sample with a copy button, on the developer pages (Developers in the
// app, Resources on the public site).
import { CopyButton } from "@/components/copilot/ui";

export default function CodeBlock({ children, label }: { children: string; label?: string }) {
  return (
    <div className="overflow-hidden rounded-xl bg-ink">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[10.5px] uppercase tracking-wider text-white/50">{label ?? "shell"}</span>
        <CopyButton text={children} variant="onDark" />
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[12.5px] leading-relaxed text-canvas-2">
        <code>{children}</code>
      </pre>
    </div>
  );
}
