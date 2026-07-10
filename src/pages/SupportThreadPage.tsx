import { useParams, useLocation } from "wouter";
import { SupportConversation } from "@/components/support/SupportConversation";

export default function SupportThreadPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const threadId = params.id;

  if (!threadId) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <p>Thread not found</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <SupportConversation threadId={threadId} onBack={() => setLocation("/support")} />
    </div>
  );
}
