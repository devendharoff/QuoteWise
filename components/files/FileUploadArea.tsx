"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import { MAX_FILE_SIZE_BYTES } from "@/lib/types/domain";

const ALLOWED_EXTENSIONS = ["pdf", "xlsx", "xls", "csv", "jpg", "jpeg", "png"];

export function validateClientFile(file: File): string | null {
  if (file.size === 0) return `"${file.name}" is empty (0 bytes).`;
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `"${file.name}" exceeds 20 MB limit.`;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `"${file.name}" is unsupported. Allowed: PDF, XLSX, CSV, JPG, PNG.`;
  }
  return null;
}

export function FileUploadArea({
  files,
  onFilesChange,
  onValidationError,
  disabled = false,
}: {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onValidationError: (msg: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleIncoming = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid: File[] = [];
    for (const f of Array.from(incoming)) {
      const err = validateClientFile(f);
      if (err) {
        onValidationError(err);
      } else {
        valid.push(f);
      }
    }
    if (valid.length > 0) {
      onFilesChange([...files, ...valid]);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled) handleIncoming(e.dataTransfer.files);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          dragOver
            ? "border-indigo-500 bg-indigo-50/70"
            : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50"
        } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => handleIncoming(e.target.files)}
          disabled={disabled}
        />
        <UploadCloud className="mx-auto h-9 w-9 text-indigo-600" />
        <p className="mt-2 text-sm font-semibold text-slate-800">
          Drop supplier quotation files here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Supports PDF, XLSX, CSV, JPG, PNG up to 20 MB per file
        </p>
      </div>

      {files.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between px-4 py-2.5 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span className="font-medium text-slate-800">{file.name}</span>
                <span className="text-xs text-slate-500">
                  ({(file.size / 1024).toFixed(1)} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => onFilesChange(files.filter((_, i) => i !== idx))}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
