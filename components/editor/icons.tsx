import {
  Code2,
  Columns2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Image as ImageIcon,
  Images,
  Info,
  List,
  ListOrdered,
  ListTree,
  Minus,
  Pilcrow,
  Quote,
  Table2,
  SquarePlay,
  type LucideIcon,
} from "lucide-react";
import type { BlockId } from "./commands";

export const BLOCK_ICONS: Record<BlockId, LucideIcon> = {
  paragraph: Pilcrow,
  h1: Heading1,
  h2: Heading2,
  h3: Heading3,
  h4: Heading4,
  h5: Heading5,
  h6: Heading6,
  bulletList: List,
  orderedList: ListOrdered,
  blockquote: Quote,
  callout: Info,
  codeBlock: Code2,
  divider: Minus,
  table: Table2,
  image: ImageIcon,
  gallery: Images,
  mediaText: Columns2,
  youtube: SquarePlay,
  toc: ListTree,
};

export function BlockIcon({ id, className = "size-4" }: { id: BlockId; className?: string }) {
  const Icon = BLOCK_ICONS[id];
  return <Icon className={className} aria-hidden="true" />;
}
