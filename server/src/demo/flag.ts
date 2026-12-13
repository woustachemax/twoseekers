export function resolveDemoBots(raw: string | undefined, nodeEnv: string | undefined) {
  const value = raw?.trim().toLowerCase();
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return nodeEnv !== "production";
}
