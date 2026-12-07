"use client";

import React from "react";
import { X, Download, ExternalLink } from "lucide-react";
import type { QuotationDocument } from "@/lib/types/domain";

export function FilePreviewModal({
  open,
  document,
  previewUrl,
  downloadUrl,
  onClose,
}: {
  open: boolean;
  document: QuotationDocument | null;
  previewUrl: string | null;
  downloadUrl: string | null;
  onClose: () => void;
}) {
  if (!open || !document) return null;

  const isImage = document.file_type === "JPG" || document.file_type === "PNG";
  const isPdf = document.file_type === "PDF";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{document.file_name}</h3>
            <p className="text-xs text-slate-500">
              {document.supplier_name} • {document.file_type} •{" "}
              {(document.file_size / 1024).toFixed(1)} KB
            </p>
          </div>
          <div className="flex items-center gap-2">
            {downloadUrl && (
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
            {previewUrl && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Signed URL
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          {!previewUrl ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Generating short-lived signed URL...
            </div>
          ) : isImage ? (
            <div className="flex h-full items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={document.file_name}
                className="max-h-full max-w-full rounded-lg border border-slate-200 bg-white shadow"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={previewUrl}
              title={document.file_name}
              className="h-full w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-800">
                Inline preview is available for PDF, JPG, and PNG files.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                For {document.file_type} spreadsheets, use Download or inspect extracted line items in Document Review.
              </p>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Download className="h-4 w-4" />
                  Download {document.file_name}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
