import { ScreenFlow } from "./screen-flow";

export default async function ScreenPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { edit, notice } = await searchParams;
  return <ScreenFlow edit={edit === "1"} notice={typeof notice === "string" ? notice : null} />;
}
