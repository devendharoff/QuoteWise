import crypto from "crypto";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  type AllowedFileType,
} from "@/lib/types/domain";

const EXTENSION_MAP: Record<string, AllowedFileType> = {
  pdf: "PDF",
  xlsx: "XLSX",
  xls: "XLSX",
  csv: "CSV",
  jpg: "JPG",
  jpeg: "JPG",
  png: "PNG",
};

export interface ValidatedFileInfo {
  fileType: AllowedFileType;
  mimeType: string;
  fileSize: number;
  sha256Hash: string;
}

export function validateUploadedFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): { ok: true; data: ValidatedFileInfo } | { ok: false; error: string } {
  if (!fileName || fileName.trim().length === 0) {
    return { ok: false, error: "File name is required." };
  }

  if (buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty (0 bytes)." };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `File exceeds the maximum allowed size of ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB.`,
    };
  }

  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const typeFromExt = EXTENSION_MAP[ext];
  const normalizedMime = (mimeType || "").toLowerCase().split(";")[0].trim();
  const typeFromMime = ALLOWED_MIME_TYPES[normalizedMime];

  const resolvedType = typeFromMime ?? typeFromExt;
  if (!resolvedType) {
    return {
      ok: false,
      error: `Unsupported file type "${ext || normalizedMime}". Allowed types: PDF, XLSX, CSV, JPG, PNG.`,
    };
  }

  // Basic magic-byte sanity checks for binary formats
  if (resolvedType === "PDF" && !buffer.subarray(0, 4).toString("ascii").startsWith("%PDF")) {
    return { ok: false, error: "Invalid PDF file signature." };
  }
  if (
    resolvedType === "PNG" &&
    !(buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)
  ) {
    return { ok: false, error: "Invalid PNG file signature." };
  }
  if (resolvedType === "JPG" && !(buffer[0] === 0xff && buffer[1] === 0xd8)) {
    return { ok: false, error: "Invalid JPEG file signature." };
  }

  const sha256Hash = crypto.createHash("sha256").update(buffer).digest("hex");

  return {
    ok: true,
    data: {
      fileType: resolvedType,
      mimeType: normalizedMime || "application/octet-stream",
      fileSize: buffer.length,
      sha256Hash,
    },
  };
}
