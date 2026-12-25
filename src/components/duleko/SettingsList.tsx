import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A plain grouped list - small heading, then one white card of rows split
 * by hairlines. Used for Profile's Settings and About Duleko so both read
 * like a phone's own settings screen.
 */
export function ListGroup({
  title,
  action,
  footer,
  children,
  className,
}: {
  title?: string;
  /** A small text action beside the heading - "Edit". */
  action?: { label: string; onClick: () => void };
  /** A short note under the card. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1 pb-1.5">
          {title && <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</h3>}
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="-my-1 shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800"
            >
              {action.label}
            </button>
          )}
        </div>
      )}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-surface">
        {children}
      </div>
      {footer && <p className="px-1 pt-1.5 text-[11px] leading-relaxed text-slate-500">{footer}</p>}
    </section>
  );
}

/**
 * A settings card with its heading inside, like Profile's other cards: a
 * small green icon, the title, an optional line under it, then the rows.
 */
export function ListCard({
  icon: Icon,
  title,
  hint,
  action,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  hint?: React.ReactNode;
  /** Beside the heading - a count, a small link. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm", className)}>
      <div className="flex items-center gap-2.5 px-3.5 pb-1 pt-3.5">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-slate-900">{title}</h3>
          {hint && <p className="text-[11px] leading-snug text-slate-500 sm:text-xs">{hint}</p>}
        </span>
        {action}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}

type RowTarget =
  | { to: React.ComponentProps<typeof Link>["to"]; params?: Record<string, string>; hash?: string }
  | { href: string; external?: boolean }
  | { onClick: () => void }
  | object;

/**
 * One row: icon, title, an optional one-line hint, and whatever sits on the
 * right (a switch, a value). Pass `to`, `href` or `onClick` to make the
 * whole row tappable - it then gets a chevron unless `trailing` says
 * otherwise.
 */
export function ListRow({
  icon: Icon,
  title,
  hint,
  trailing,
  tone = "default",
  boxed,
  disabled,
  expanded,
  ...target
}: {
  icon: LucideIcon | ((props: { className?: string; "aria-hidden"?: boolean }) => React.ReactElement);
  title: React.ReactNode;
  hint?: React.ReactNode;
  trailing?: React.ReactNode;
  tone?: "default" | "danger";
  /** Puts the icon in a small grey square - the rows in a ListCard. */
  boxed?: boolean;
  disabled?: boolean;
  /** For a row that opens something beneath it. */
  expanded?: boolean;
} & RowTarget) {
  const interactive = "to" in target || "href" in target || "onClick" in target;
  const danger = tone === "danger";

  const body = (
    <>
      {boxed ? (
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            danger ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      ) : (
        <Icon className={cn("h-4 w-4 shrink-0", danger ? "text-red-500" : "text-slate-400")} aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-medium", danger ? "text-red-600" : "text-slate-900")}>
          {title}
        </span>
        {hint && <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 sm:text-xs">{hint}</span>}
      </span>
      {trailing ??
        (interactive && !danger && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden />)}
    </>
  );

  const className = cn(
    "flex min-h-11 w-full items-center gap-3 px-3.5 py-2.5 text-left",
    interactive && "transition-colors hover:bg-slate-50 disabled:opacity-60",
  );

  if ("to" in target) {
    return (
      <Link to={target.to} params={target.params as never} hash={target.hash} className={className}>
        {body}
      </Link>
    );
  }
  if ("href" in target) {
    return (
      <a
        href={target.href}
        className={className}
        {...(target.external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {body}
      </a>
    );
  }
  if ("onClick" in target) {
    return (
      <button
        type="button"
        onClick={target.onClick}
        disabled={disabled}
        aria-expanded={expanded}
        className={className}
      >
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}
