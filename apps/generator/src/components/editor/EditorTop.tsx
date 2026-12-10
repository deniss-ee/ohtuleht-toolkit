import type { ReactNode } from "react";
import { ArrowLeft, CheckCircle2, TriangleAlert } from "lucide-react";
import type { Problem } from "@ohtuleht/templates";
import { goTo, HoverPill } from "@/components/editor/HoverPill";
import { Button } from "@/components/ui/button";

// The top bar of the full-screen editors (articles banner, image slider, header bar): Back, the name, the version switch,
// the pill that says what is still missing, and then the editor's own buttons (children).
export function EditorTop({
  onBack,
  backLabel,
  title,
  subtitle,
  version,
  status,
  children,
}: {
  onBack: () => void;
  backLabel: string;
  title: string;
  subtitle: ReactNode;
  version?: ReactNode;
  // the pill: its words, and the problems it lists (a click on one jumps to the field)
  status: { issues: Problem[]; ready: string; done: string; toFix: (n: number) => string; toFixTitle: string; help?: string };
  children: ReactNode;
}) {
  const { issues } = status;
  const ok = issues.length === 0;
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b px-3 py-2 lg:h-14 lg:flex-nowrap lg:gap-3 lg:px-4 lg:py-0">
      <Button variant="ghost" size="sm" className="gap-2" onClick={onBack}>
        <ArrowLeft className="size-4" />
        <span className="hidden sm:inline">{backLabel}</span>
      </Button>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold leading-tight">{title}</div>
        <div className="text-xs text-muted-foreground">{subtitle}</div>
      </div>
      {version}
      <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap lg:gap-3">
        <HoverPill
          tone={ok ? "ok" : "warn"}
          icon={ok ? <CheckCircle2 className="size-3.5 text-green-600" /> : <TriangleAlert className="size-3.5 text-yellow-600" />}
          label={ok ? status.ready : status.toFix(issues.length)}
          short={ok ? undefined : issues.length}
        >
          {(close) =>
            ok ? (
              <p className="text-sm">{status.done}</p>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium">{status.toFixTitle}</p>
                {status.help && <p className="text-xs text-muted-foreground">{status.help}</p>}
                <ul className="space-y-1">
                  {issues.map((p) => (
                    <li key={p.field + p.message}>
                      <button
                        type="button"
                        className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          close();
                          goTo(p.field);
                        }}
                      >
                        {p.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          }
        </HoverPill>
        {children}
      </div>
    </header>
  );
}
