import JSZip from "jszip";
import rawTemplate from "./session.md?raw";

const FOLDER_NAME = "strudel-hub-session";

/** Replace {{HOST}} placeholder with the current browser origin. */
export function resolveTemplate(): string {
  return rawTemplate.replaceAll("{{HOST}}", window.location.origin);
}

/**
 * Generate a .skill file (zip) and trigger a browser download.
 */
export async function downloadSkillFile(): Promise<void> {
  const zip = new JSZip();
  zip.file(`${FOLDER_NAME}/SKILL.md`, resolveTemplate());

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${FOLDER_NAME}.skill`;
  a.click();
  URL.revokeObjectURL(url);
}
