import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Safely triggers download of a Blob as a file in the browser.
 * Validates against server error payloads and defers URL.revokeObjectURL
 * to avoid the classic Chromium race condition that produces corrupted / 0-byte PDFs.
 */
export async function downloadBlob(blob: Blob | any, filename: string): Promise<void> {
  const actualBlob: Blob = blob instanceof Blob ? blob : new Blob([blob]);

  // Check if response is actually a JSON error payload
  if (actualBlob.type && actualBlob.type.includes("application/json")) {
    const text = await actualBlob.text();
    try {
      const json = JSON.parse(text);
      throw new Error(json.message || json.error || "File export failed on server.");
    } catch (e: any) {
      if (e.message) throw e;
      throw new Error(text || "File export failed on server.");
    }
  }

  // Ensure PDF MIME type for pdf downloads
  const finalBlob = filename.toLowerCase().endsWith(".pdf") && actualBlob.type !== "application/pdf"
    ? new Blob([actualBlob], { type: "application/pdf" })
    : actualBlob;

  const url = window.URL.createObjectURL(finalBlob);
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();

  // Defer revocation to give Chromium's background download manager time to stream the data
  setTimeout(() => {
    try {
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
      window.URL.revokeObjectURL(url);
    } catch {
      // Ignored if already cleaned up
    }
  }, 1000);
}
