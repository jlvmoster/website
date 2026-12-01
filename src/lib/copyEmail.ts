export type CopyEmailResult = "copied" | "mailto";

type ClipboardLike = {
  writeText?: (value: string) => Promise<void>;
};

export async function copyEmailAddress(
  email: string,
  clipboard: ClipboardLike | null | undefined,
): Promise<CopyEmailResult> {
  if (!clipboard?.writeText) return "mailto";
  try {
    await clipboard.writeText(email);
    return "copied";
  } catch {
    return "mailto";
  }
}
