import { useState, useCallback } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, Copy, Check, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadSkillFile, resolveTemplate } from "@/lib/skills/download-skill";
import { toast } from "sonner";

/** Strip YAML frontmatter (--- ... ---) from the template. */
function stripFrontmatter(md: string): string {
  const match = md.match(/^---\n[\s\S]*?\n---\n/);
  return match ? md.slice(match[0].length).trimStart() : md;
}

export function SkillPanel() {
  const [copied, setCopied] = useState(false);
  const content = stripFrontmatter(resolveTemplate());

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [content]);

  const handleDownload = useCallback(async () => {
    await downloadSkillFile();
    toast.success("Skill file downloaded!", {
      description:
        "Add it to your AI agent (e.g. Claude AI) to let it push code and control playback. For private sessions, remember to replace YOUR_API_KEY with your actual API key.",
      duration: 10000,
    });
  }, []);

  return (
    <div className="min-w-[32rem] w-[32rem] h-full border-l border-[oklch(1_0_0_/_6%)] flex flex-col bg-gradient-to-b from-[oklch(0.13_0.018_280)] to-[oklch(0.11_0.012_280)]">
      {/* Header */}
      <div className="relative flex items-center justify-between px-4 py-3 border-b border-[oklch(1_0_0_/_6%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.541_0.281_293_/_4%)] to-transparent pointer-events-none" />
        <div className="relative flex items-center gap-2.5">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[oklch(0.541_0.281_293_/_12%)] border border-[oklch(0.541_0.281_293_/_20%)]">
            <Bot className="h-3 w-3 text-[oklch(0.541_0.281_293)]" />
          </div>
          <span className="text-[13px] font-semibold tracking-tight text-[oklch(0.93_0.01_280)]">
            AI Skill
          </span>
        </div>
        <div className="relative flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-7 text-xs transition-all duration-200"
          >
            {copied ? <Check className="h-3 w-3 text-[oklch(0.723_0.219_149)]" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied!" : "Copy"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownload}
            className="h-7 text-xs transition-all duration-200"
          >
            <Download className="h-3 w-3" />
            .skill
          </Button>
        </div>
      </div>

      {/* Content — markdown preview */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden history-scrollbar p-4 skill-markdown">
        <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
      </div>
    </div>
  );
}
