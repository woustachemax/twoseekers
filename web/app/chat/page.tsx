import { ChatRoom } from "./chat-room";

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { demo } = await searchParams;
  return <ChatRoom demo={demo === "1"} />;
}
