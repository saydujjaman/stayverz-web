import type { ViewRow, ViewStat } from "@/types/view";
import { ListCard, ListRow, RowAction } from "./list";
import { rowIcons } from "./row-icons";
import { StatCard, StatGrid } from "./stat-card";
import { Tag } from "./tag";

/** Renders backend-composed rows in the handoff's list card. */
export function ViewRows({ rows }: { rows: readonly ViewRow[] }) {
  return (
    <ListCard>
      {rows.map((row) => (
        <ListRow
          key={row.id}
          icon={row.icon ? rowIcons[row.icon] : undefined}
          title={row.title}
          subtitle={row.subtitle}
          href={row.action ? undefined : (row.href ?? undefined)}
          trailing={
            row.action ? (
              <RowAction href={row.action.href}>{row.action.label}</RowAction>
            ) : row.tag ? (
              <Tag tone={row.tag.tone}>{row.tag.label}</Tag>
            ) : null
          }
        />
      ))}
    </ListCard>
  );
}

export function ViewStats({ stats }: { stats: readonly ViewStat[] }) {
  return (
    <StatGrid columns={stats.length >= 4 ? 4 : 3}>
      {stats.map((stat) => (
        <StatCard key={stat.label} label={stat.label} value={stat.value} note={stat.note} />
      ))}
    </StatGrid>
  );
}
