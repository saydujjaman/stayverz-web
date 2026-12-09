import { getSessionUser } from "@/lib/auth/session";
import { getAIRecommendations } from "@/lib/api/ai";
import { AssistantPanel } from "./assistant-panel";

export async function HostAssistantPanel() {
  const user = await getSessionUser();
  if (!user) return null;
  const suggestions = await getAIRecommendations().catch(() => []);
  return <AssistantPanel suggestions={suggestions} hostName={user.name.split(" ")[0] ?? user.name} />;
}
