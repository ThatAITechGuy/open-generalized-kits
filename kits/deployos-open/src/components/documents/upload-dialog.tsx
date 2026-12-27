"use client";

import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface UploadDocumentDialogProps {
  workerId: string;
  open: boolean;
  onClose: () => void;
}

const documentTypes = [
  "Passport",
  "TESDA Certificate",
  "Medical Certificate",
  "NBI Clearance",
  "Police Clearance",
  "Employment Contract",
  "OEC (Overseas Employment Certificate)",
  "PDOS Certificate",
  "Visa",
  "Work Permit",
  "Insurance Certificate",
  "Skills Assessment",
  "Other",
];

export function UploadDocumentDialog({ workerId, open, onClose }: UploadDocumentDialogProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createDoc = useMutation(
    trpc.documents.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.documents.listByWorker.queryKey({ workerId }),
        });
        queryClient.invalidateQueries({
          queryKey: trpc.documents.getExpirySummary.queryKey(),
        });
        handleClose();
      },
      onError: (err) => setError(err.message),
    })
  );

  const handleClose = () => {
    setFile(null);
    setError(null);
    setUploading(false);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(selected.type)) {
      setError("Only PDF, JPEG, PNG, or WebP files are allowed.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError("File must be under 10MB.");
      return;
    }

    setError(null);
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const fd = new FormData(e.currentTarget);
    const docName = fd.get("name") as string;
    const docType = fd.get("type") as string;
    const issueDate = (fd.get("issueDate") as string) || undefined;
    const expiryDate = (fd.get("expiryDate") as string) || undefined;
    const notes = (fd.get("notes") as string) || undefined;

    let fileUrl: string | undefined;
    let fileKey: string | undefined;
    let fileSizeBytes: number | undefined;
    let mimeType: string | undefined;

    // Upload file to R2 if selected
    if (file) {
      setUploading(true);
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type,
            fileSize: file.size,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to get upload URL");
        }

        const { uploadUrl, fileKey: key } = await res.json();

        // Upload directly to R2
        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });

        if (!uploadRes.ok) throw new Error("Failed to upload file");

        fileKey = key;
        fileUrl = key; // Store the key as URL reference
        fileSizeBytes = file.size;
        mimeType = file.type;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    createDoc.mutate({
      workerId,
      name: docName,
      type: docType,
      fileUrl,
      fileKey,
      fileSizeBytes,
      mimeType,
      issueDate,
      expiryDate,
      status: file ? "uploaded" : "pending",
      notes,
    });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />
      <div className="relative bg-white dark:bg-gray-950 rounded-lg shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Upload className="h-5 w-5" /> Upload Document
          </h2>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {error && (
          <div className="mx-4 mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="text-sm font-medium">Document Name <span className="text-red-500">*</span></label>
            <Input name="name" required placeholder="e.g. Passport - Juan Dela Cruz" />
          </div>

          <div>
            <label className="text-sm font-medium">Document Type <span className="text-red-500">*</span></label>
            <select name="type" required className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
              <option value="">Select type...</option>
              {documentTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Issue Date</label>
              <Input name="issueDate" type="date" />
            </div>
            <div>
              <label className="text-sm font-medium">Expiry Date</label>
              <Input name="expiryDate" type="date" />
            </div>
          </div>

          {/* File drop zone */}
          <div>
            <label className="text-sm font-medium">File</label>
            <div
              className="mt-1 border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
              />
              {file ? (
                <div className="flex items-center justify-center gap-2 text-sm">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <span className="font-medium">{file.name}</span>
                  <span className="text-muted-foreground">({(file.size / 1024).toFixed(0)} KB)</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <>
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Click to select a file
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PDF, JPEG, PNG, or WebP (max 10MB)
                  </p>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Notes</label>
            <textarea
              name="notes"
              className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>Cancel</Button>
            <Button type="submit" disabled={uploading || createDoc.isPending}>
              {(uploading || createDoc.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {uploading ? "Uploading..." : createDoc.isPending ? "Saving..." : "Upload Document"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
