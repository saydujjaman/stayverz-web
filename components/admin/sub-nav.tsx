import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** Tabs between the pages of one module (route links, so each tab has its own URL). */
export function SubNav({ current, items }: { current: string; items: { href: string; label: string }[] }) {
  return (
    <nav className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] desktop:mx-0 desktop:px-0 [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-2 border-b border-border/80">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.href === current ? "page" : undefined}
              className={cn("-mb-px flex h-10 items-center whitespace-nowrap border-b-2 px-3 text-[13px] font-medium transition-colors", item.href === current ? "border-primary font-semibold text-ink" : "border-transparent text-ink-subtle hover:border-border-strong hover:text-ink")}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
