/** Props Next.js passes to admin pages. */
export type SearchParams = Record<string, string | string[] | undefined>;

export interface ListPageProps {
  searchParams: Promise<SearchParams>;
}

export interface DetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}
