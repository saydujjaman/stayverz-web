import { redirect } from "next/navigation";
import { draftHref } from "@/config/onboarding";

export default async function DraftPage({ params }: PageProps<"/[lang]/host/listings/new/[draftId]">) {
  redirect(draftHref((await params).draftId, "place"));
}
