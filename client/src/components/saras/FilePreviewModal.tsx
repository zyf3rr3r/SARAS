import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FileText,
  FileCode,
  Download,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  AlertCircle,
  WrapText,
  Eye,
  FileQuestion,
  RefreshCw,
  Table2,
  FunctionSquare,
  BarChart3,
  ListOrdered,
  BookOpen,
} from "lucide-react";
import { submissionsApi, type SubmissionFile } from "@/api/services";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils";

interface FilePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: SubmissionFile | null;
  submissionId: number | string | null;
  studentName?: string;
}

const CODE_EXTENSIONS = new Set([
  "c",
  "h",
  "cpp",
  "cc",
  "java",
  "py",
  "sql",
  "js",
  "jsx",
  "ts",
  "tsx",
  "php",
  "html",
  "htm",
  "css",
  "json",
  "xml",
  "txt",
  "md",
  "yaml",
  "yml",
  "sh",
  "env",
]);

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp"]);

function getFileExtension(filename?: string): string {
  if (!filename) return "";
  const parts = filename.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

function getFileTypeLabel(ext: string): string {
  switch (ext) {
    case "c":
    case "h":
    case "cpp":
      return "C/C++ Source";
    case "java":
      return "Java Source";
    case "py":
      return "Python Script";
    case "sql":
      return "SQL Script";
    case "js":
    case "jsx":
      return "JavaScript";
    case "ts":
    case "tsx":
      return "TypeScript";
    case "php":
      return "PHP Script";
    case "html":
    case "htm":
      return "HTML Document";
    case "css":
      return "CSS Stylesheet";
    case "json":
      return "JSON Data";
    case "pdf":
      return "PDF Document";
    case "png":
    case "jpg":
    case "jpeg":
    case "webp":
    case "svg":
      return "Image";
    case "docx":
    case "doc":
      return "Word Document";
    case "xlsx":
    case "xls":
      return "Excel Spreadsheet";
    case "csv":
      return "CSV Spreadsheet";
    case "zip":
      return "ZIP Archive";
    default:
      return ext ? ext.toUpperCase() : "File";
  }
}

export default function FilePreviewModal({
  open,
  onOpenChange,
  file,
  submissionId,
  studentName,
}: FilePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [officeData, setOfficeData] = useState<any | null>(null);
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(true);
  const [downloading, setDownloading] = useState(false);

  // Spreadsheet view state
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [selectedCell, setSelectedCell] = useState<{
    address: string;
    value: string;
    formula?: string | null;
  } | null>(null);
  const [showFormulaAudit, setShowFormulaAudit] = useState(false);

  // Word view state
  const [showWordOutline, setShowWordOutline] = useState(true);

  const ext = useMemo(() => getFileExtension(file?.original_name), [file?.original_name]);
  const isCodeOrText = useMemo(() => CODE_EXTENSIONS.has(ext), [ext]);
  const isPdf = ext === "pdf";
  const isImage = useMemo(() => IMAGE_EXTENSIONS.has(ext), [ext]);
  const isWord = ext === "docx" || ext === "doc";
  const isSpreadsheet = ext === "xlsx" || ext === "xls" || ext === "csv";
  const isSupportedPreview = isCodeOrText || isPdf || isImage || isWord || isSpreadsheet;

  const cleanupBlob = useCallback(() => {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      setBlobUrl(null);
    }
  }, [blobUrl]);

  const loadFileContent = useCallback(async () => {
    if (!open || !file || !submissionId) return;

    if (!isSupportedPreview) {
      setLoading(false);
      setError(null);
      setTextContent(null);
      setOfficeData(null);
      cleanupBlob();
      return;
    }

    setLoading(true);
    setError(null);
    cleanupBlob();
    setTextContent(null);
    setOfficeData(null);
    setActiveSheetIndex(0);
    setSelectedCell(null);

    try {
      if (isWord || isSpreadsheet) {
        // Office inspection endpoint
        const res = await submissionsApi.inspectFile(Number(submissionId), file.id);
        if (res.data?.data) {
          setOfficeData(res.data.data);
          // Auto select first cell with formula or value if spreadsheet
          if (isSpreadsheet && res.data.data.sheets?.[0]?.grid) {
            const firstSheet = res.data.data.sheets[0];
            const firstRowKey = Object.keys(firstSheet.grid)[0];
            if (firstRowKey && firstSheet.grid[firstRowKey]) {
              const firstColKey = Object.keys(firstSheet.grid[firstRowKey])[0];
              if (firstColKey) {
                const c = firstSheet.grid[firstRowKey][firstColKey];
                setSelectedCell({
                  address: c.address,
                  value: c.value,
                  formula: c.formula,
                });
              }
            }
          }
        } else {
          setError("Document inspection data is unavailable.");
        }
      } else {
        // Code / text / PDF / image endpoint
        const res = await submissionsApi.previewFile(Number(submissionId), file.id);
        const rawBlob: Blob = res.data instanceof Blob ? res.data : new Blob([res.data]);

        if (isCodeOrText) {
          const text = await rawBlob.text();
          setTextContent(text);
        } else if (isPdf) {
          const pdfBlob = new Blob([rawBlob], { type: "application/pdf" });
          const url = URL.createObjectURL(pdfBlob);
          setBlobUrl(url);
        } else if (isImage) {
          const mime = rawBlob.type || `image/${ext === "svg" ? "svg+xml" : ext}`;
          const imageBlob = new Blob([rawBlob], { type: mime });
          const url = URL.createObjectURL(imageBlob);
          setBlobUrl(url);
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Could not load the file preview from the server. Check your connection or use download."
      );
    } finally {
      setLoading(false);
    }
  }, [
    open,
    file,
    submissionId,
    isSupportedPreview,
    isWord,
    isSpreadsheet,
    isCodeOrText,
    isPdf,
    isImage,
    ext,
    cleanupBlob,
  ]);

  useEffect(() => {
    if (open && file) {
      void loadFileContent();
    } else {
      cleanupBlob();
      setTextContent(null);
      setOfficeData(null);
      setError(null);
      setCopied(false);
    }
  }, [open, file?.id]);

  useEffect(() => {
    return () => {
      cleanupBlob();
    };
  }, [cleanupBlob]);

  const handleCopy = async () => {
    const textToCopy = textContent || officeData?.full_text;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      toast.success("Content copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy content to clipboard");
    }
  };

  const handleDownload = async () => {
    if (!file || !submissionId) return;
    setDownloading(true);
    try {
      const res = await submissionsApi.downloadFile(Number(submissionId), file.id);
      const filename = file.original_name || `submission_file_${file.id}`;
      await downloadBlob(res.data, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to download file");
    } finally {
      setDownloading(false);
    }
  };

  const handleOpenPdfExternal = () => {
    if (!blobUrl) return;
    window.open(blobUrl, "_blank", "noopener,noreferrer");
  };

  const codeLines = useMemo(() => {
    if (textContent === null) return [];
    return textContent.split(/\r\n|\r|\n/);
  }, [textContent]);

  const fileSizeLabel = file?.file_size
    ? file.file_size < 1024 * 1024
      ? `${Math.round(file.file_size / 1024)} KB`
      : `${(file.file_size / (1024 * 1024)).toFixed(2)} MB`
    : "";

  const activeSheet = useMemo(() => {
    if (!isSpreadsheet || !officeData?.sheets) return null;
    return officeData.sheets[activeSheetIndex] || officeData.sheets[0] || null;
  }, [isSpreadsheet, officeData, activeSheetIndex]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-2rem)] sm:max-w-5xl max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden bg-white border border-[#E4E7EE] shadow-xl rounded-2xl">
        {/* Modal Header */}
        <DialogHeader className="p-4 sm:p-5 border-b border-[#E4E7EE] bg-[#F8FAFC] flex-shrink-0 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-8">
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold text-[#1D2433] truncate">
                {file?.original_name ?? "File Preview"}
              </DialogTitle>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold font-mono uppercase bg-[#2A4AA8]/10 text-[#2A4AA8] border border-[#2A4AA8]/20">
                  {getFileTypeLabel(ext)}
                </span>
                {fileSizeLabel && (
                  <span className="text-xs text-[#64748B] font-mono tabular-nums">{fileSizeLabel}</span>
                )}
                {studentName && (
                  <span className="text-xs text-[#64748B]">
                    · <span className="font-semibold text-[#1D2433]">{studentName}</span>
                  </span>
                )}
              </div>
              <DialogDescription className="sr-only">
                Preview for {file?.original_name}
              </DialogDescription>
            </div>

            {/* Quick Header Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Word outline toggle */}
              {isWord && officeData?.headings?.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowWordOutline(!showWordOutline)}
                  className={`inline-flex min-h-[38px] items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    showWordOutline
                      ? "bg-[#1E3576] text-white border-[#1E3576]"
                      : "bg-white text-[#475467] border-[#E4E7EE] hover:bg-slate-50"
                  }`}
                  title="Toggle document outline"
                >
                  <ListOrdered size={13} />
                  <span className="hidden sm:inline">Outline</span>
                </button>
              )}

              {/* Spreadsheet formula audit toggle */}
              {isSpreadsheet && officeData?.total_formulas > 0 && (
                <button
                  type="button"
                  onClick={() => setShowFormulaAudit(!showFormulaAudit)}
                  className={`inline-flex min-h-[38px] items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                    showFormulaAudit
                      ? "bg-[#0A6B0A] text-white border-[#0A6B0A]"
                      : "bg-white text-[#475467] border-[#E4E7EE] hover:bg-slate-50"
                  }`}
                  title="Toggle formula list"
                >
                  <FunctionSquare size={13} />
                  <span className="hidden sm:inline">Formulas ({officeData.total_formulas})</span>
                </button>
              )}

              {/* Code wrap toggle */}
              {isCodeOrText && textContent !== null && (
                <button
                  type="button"
                  onClick={() => setWrapLines(!wrapLines)}
                  className={`inline-flex min-h-[38px] items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    wrapLines
                      ? "bg-[#1E3576] text-white border-[#1E3576]"
                      : "bg-white text-[#475467] border-[#E4E7EE] hover:bg-slate-50"
                  }`}
                  title="Toggle word wrapping"
                >
                  <WrapText size={13} />
                  <span className="hidden sm:inline">Wrap</span>
                </button>
              )}

              {/* Copy content button */}
              {(isCodeOrText || isWord) && (textContent !== null || officeData?.full_text) && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[38px] items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#475467] border border-[#E4E7EE] hover:bg-slate-50 transition-colors"
                  title="Copy contents"
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span className="hidden sm:inline">Copy</span>
                    </>
                  )}
                </button>
              )}

              {/* PDF external tab */}
              {isPdf && blobUrl && (
                <button
                  type="button"
                  onClick={handleOpenPdfExternal}
                  className="inline-flex min-h-[38px] items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#2A4AA8] border border-[#E4E7EE] hover:bg-slate-50 transition-colors"
                  title="Open PDF in a new tab"
                >
                  <ExternalLink size={13} />
                  <span className="hidden sm:inline">New tab</span>
                </button>
              )}

              {/* Download original */}
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A4AA8] text-white hover:bg-[#1E3576] disabled:opacity-60 transition-colors"
                title="Download file"
              >
                {downloading ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Download size={13} />
                )}
                <span>Download</span>
              </button>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Content Body */}
        <div className="flex-1 overflow-auto p-4 bg-[#F8FAFC]">
          {loading && (
            <div className="flex flex-col items-center justify-center py-24 text-[#64748B] gap-3">
              <Loader2 size={24} className="animate-spin text-[#2A4AA8]" />
              <p className="text-xs font-semibold">Loading deliverable preview...</p>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3 max-w-lg mx-auto my-8">
              <AlertCircle size={24} className="mx-auto text-rose-600" />
              <p className="text-sm font-semibold text-rose-900">{error}</p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={loadFileContent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-300 text-rose-800 hover:bg-rose-100/50"
                >
                  <RefreshCw size={13} />
                  Retry preview
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2A4AA8] text-white hover:bg-[#1E3576]"
                >
                  <Download size={13} />
                  Download file
                </button>
              </div>
            </div>
          )}

          {!loading && !error && !isSupportedPreview && (
            <div className="rounded-xl border border-[#E4E7EE] bg-white p-8 text-center space-y-4 max-w-lg mx-auto my-8 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-[#2A4AA8]/10 text-[#2A4AA8] flex items-center justify-center mx-auto">
                <FileQuestion size={24} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#1D2433]">
                  Direct Preview Not Available for {ext ? ext.toUpperCase() : "this format"}
                </h4>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  Direct inspection is active for source code, SQL, web files, Word reports (.docx),
                  Excel spreadsheets (.xlsx, .csv), and PDFs. For this deliverable, please download
                  the original file.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#1E3576] text-white hover:bg-[#172554] shadow-xs"
              >
                {downloading ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Download size={13} />
                )}
                Download {file?.original_name}
              </button>
            </div>
          )}

          {/* 1. CODE / TEXT VIEWER */}
          {!loading && !error && isCodeOrText && textContent !== null && (
            <div className="rounded-xl border border-[#334155] bg-[#0F172A] text-[#E2E8F0] shadow-inner overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 bg-[#1E293B] border-b border-[#334155] text-[11px] font-mono text-[#94A3B8]">
                <span>{file?.original_name}</span>
                <span>{codeLines.length} line{codeLines.length === 1 ? "" : "s"}</span>
              </div>
              <div className="overflow-auto max-h-[65vh] p-3 text-xs font-mono">
                <table className="w-full border-collapse">
                  <tbody>
                    {codeLines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-white/5 group">
                        <td className="w-10 pr-4 select-none text-right font-mono text-[11px] text-[#475569] group-hover:text-[#94A3B8] align-top">
                          {idx + 1}
                        </td>
                        <td
                          className={`font-mono text-[11px] text-[#F8FAFC] align-top ${
                            wrapLines ? "whitespace-pre-wrap break-words" : "whitespace-pre"
                          }`}
                        >
                          {line || "\u00A0"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. PDF VIEWER */}
          {!loading && !error && isPdf && blobUrl && (
            <div className="rounded-xl border border-[#CBD5E1] bg-white overflow-hidden shadow-xs">
              <iframe
                src={blobUrl}
                title={file?.original_name || "PDF Document"}
                className="w-full h-[68vh] border-0"
              />
            </div>
          )}

          {/* 3. IMAGE VIEWER */}
          {!loading && !error && isImage && blobUrl && (
            <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 flex items-center justify-center min-h-[300px]">
              <img
                src={blobUrl}
                alt={file?.original_name || "Submitted artifact"}
                className="max-h-[62vh] max-w-full rounded-lg object-contain shadow-xs"
              />
            </div>
          )}

          {/* 4. WORD DOCUMENT READER (PHASE 2) */}
          {!loading && !error && isWord && officeData && (
            <div className="space-y-4">
              {/* Document Overview Strip */}
              <div className="rounded-xl border border-[#E4E7EE] bg-white p-3.5 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-1.5 text-[#1D2433]">
                    <BookOpen size={14} className="text-[#2A4AA8]" />
                    <span className="font-bold tabular-nums">
                      {officeData.word_count?.toLocaleString() ?? 0}
                    </span>
                    <span className="text-[#64748B]">words</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#1D2433]">
                    <span className="font-bold tabular-nums">{officeData.paragraph_count ?? 0}</span>
                    <span className="text-[#64748B]">paragraphs</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#1D2433]">
                    <span className="font-bold tabular-nums">{officeData.heading_count ?? 0}</span>
                    <span className="text-[#64748B]">headings</span>
                  </div>
                  {officeData.table_count > 0 && (
                    <div className="flex items-center gap-1.5 text-[#1D2433]">
                      <Table2 size={14} className="text-[#0A6B0A]" />
                      <span className="font-bold tabular-nums">{officeData.table_count}</span>
                      <span className="text-[#64748B]">tables</span>
                    </div>
                  )}
                </div>

                {officeData.fonts?.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[#64748B] text-[11px]">
                    <span>Typefaces:</span>
                    <span className="font-mono text-[#1D2433]">
                      {officeData.fonts.slice(0, 3).join(", ")}
                    </span>
                  </div>
                )}
              </div>

              {/* Document Body & Outline */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Outline Sidebar */}
                {showWordOutline && officeData.headings?.length > 0 && (
                  <div className="lg:col-span-4 rounded-xl border border-[#E4E7EE] bg-white p-4 shadow-2xs space-y-2 sticky top-2">
                    <h4 className="text-xs font-bold text-[#1D2433] uppercase tracking-wider flex items-center gap-1.5 text-[#64748B]">
                      <ListOrdered size={13} />
                      Document Outline
                    </h4>
                    <div className="space-y-1 max-h-[55vh] overflow-auto pr-1 pt-1">
                      {officeData.headings.map((h: any, i: number) => (
                        <a
                          key={i}
                          href={`#docx-heading-${i}`}
                          className="block text-xs py-1 px-2 rounded hover:bg-[#F1F5F9] text-[#2A4AA8] font-medium truncate transition-colors"
                          title={h.text}
                        >
                          {h.text}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Main Paper View */}
                <div
                  className={`${
                    showWordOutline && officeData.headings?.length > 0
                      ? "lg:col-span-8"
                      : "lg:col-span-12"
                  } rounded-xl border border-[#CBD5E1] bg-white p-6 sm:p-10 shadow-sm max-h-[66vh] overflow-y-auto space-y-4`}
                >
                  {officeData.paragraphs?.map((p: any, idx: number) => {
                    const isHeading = Boolean(p.level);
                    const headingIndex = officeData.headings?.findIndex(
                      (h: any) => h.text === p.text
                    );

                    if (isHeading) {
                      return (
                        <h3
                          key={idx}
                          id={headingIndex >= 0 ? `docx-heading-${headingIndex}` : undefined}
                          className="text-base sm:text-lg font-bold text-[#1E3576] pt-3 pb-1 border-b border-slate-200 mt-4 first:mt-0 tracking-tight"
                        >
                          {p.text}
                        </h3>
                      );
                    }

                    return (
                      <p
                        key={idx}
                        className={`text-xs sm:text-sm text-[#334155] leading-relaxed ${
                          p.bold ? "font-semibold" : ""
                        }`}
                      >
                        {p.text}
                      </p>
                    );
                  })}

                  {/* Rendered Tables in Word Doc */}
                  {officeData.tables?.map((tbl: any, tIdx: number) => (
                    <div key={tIdx} className="pt-3 pb-2 space-y-1.5">
                      <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1">
                        <Table2 size={12} />
                        Table {tIdx + 1} ({tbl.rows} rows × {tbl.cols} cols)
                      </div>
                      <div className="overflow-x-auto rounded-lg border border-[#E4E7EE]">
                        <table className="w-full text-xs text-left">
                          <tbody>
                            {tbl.data?.map((row: string[], rIdx: number) => (
                              <tr
                                key={rIdx}
                                className={
                                  rIdx === 0
                                    ? "bg-[#F8FAFC] font-semibold text-[#1D2433] border-b border-[#E4E7EE]"
                                    : "border-b border-[#F1F5F9] hover:bg-slate-50"
                                }
                              >
                                {row.map((cellText: string, cIdx: number) => (
                                  <td key={cIdx} className="p-2.5 border-r border-[#F1F5F9] last:border-r-0">
                                    {cellText || "-"}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. EXCEL SPREADSHEET WORKBOOK VIEWER (PHASE 2) */}
          {!loading && !error && isSpreadsheet && officeData && (
            <div className="space-y-3 flex flex-col">
              {/* Top Workbook Bar */}
              <div className="rounded-xl border border-[#E4E7EE] bg-white p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 font-bold text-[#1D2433]">
                    <Table2 size={15} className="text-[#0A6B0A]" />
                    <span>{officeData.sheet_count} Sheet{officeData.sheet_count === 1 ? "" : "s"}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[#64748B]">
                    <span className="font-bold text-[#1D2433] tabular-nums">{officeData.total_formulas}</span>
                    <span>formulas</span>
                  </div>
                  <div className="flex items-center gap-1 text-[#64748B]">
                    <span className="font-bold text-[#1D2433] tabular-nums">{officeData.total_cells}</span>
                    <span>populated cells</span>
                  </div>
                  {officeData.has_charts && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <BarChart3 size={12} />
                      Embedded Charts
                    </span>
                  )}
                </div>

                {/* Detected functions pills */}
                {officeData.formula_names?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[#64748B] text-[11px]">Functions:</span>
                    {officeData.formula_names.map((fn: string) => (
                      <span
                        key={fn}
                        className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#0A6B0A]/10 text-[#0A6B0A] border border-[#0A6B0A]/20"
                      >
                        {fn}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Sheet Tabs Header */}
              {officeData.sheets?.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E4E7EE] pb-1">
                  {officeData.sheets.map((s: any, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setActiveSheetIndex(idx);
                        setSelectedCell(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        activeSheetIndex === idx
                          ? "bg-[#1E3576] text-white shadow-xs"
                          : "bg-white text-[#475467] border border-[#E4E7EE] hover:bg-slate-50"
                      }`}
                    >
                      {s.name}
                      <span className="ml-1.5 text-[10px] opacity-75 tabular-nums">
                        ({s.formula_count} fx)
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Formula Bar */}
              <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-mono shadow-inner">
                <span className="font-bold text-[#1E3576] shrink-0 w-12 border-r border-slate-200 pr-2">
                  {selectedCell?.address || "Cell"}
                </span>
                <span className="text-[#64748B] shrink-0 font-sans italic text-[11px]">fx</span>
                <span className="flex-1 font-mono text-[#1D2433] truncate">
                  {selectedCell?.formula || selectedCell?.value || "Click any cell to inspect value & formula"}
                </span>
              </div>

              {/* Formula Audit List Drawer */}
              {showFormulaAudit && activeSheet?.formulas?.length > 0 && (
                <div className="rounded-xl border border-[#0A6B0A]/30 bg-emerald-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0A6B0A]">
                    <span className="flex items-center gap-1.5">
                      <FunctionSquare size={13} />
                      Formulas in {activeSheet.name} ({activeSheet.formulas.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFormulaAudit(false)}
                      className="text-[#64748B] hover:text-[#1D2433] text-[11px]"
                    >
                      Hide
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-36 overflow-auto text-xs font-mono">
                    {activeSheet.formulas.map((f: any, i: number) => (
                      <div
                        key={i}
                        onClick={() =>
                          setSelectedCell({
                            address: f.address,
                            value: f.formula,
                            formula: f.formula,
                          })
                        }
                        className="p-1.5 rounded border border-[#0A6B0A]/20 bg-white hover:bg-emerald-50 cursor-pointer flex justify-between gap-1 truncate"
                        title={f.formula}
                      >
                        <span className="font-bold text-[#0A6B0A]">{f.address}:</span>
                        <span className="text-[#1D2433] truncate">{f.formula}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Spreadsheet Grid */}
              {activeSheet?.grid && (
                <div className="rounded-xl border border-[#CBD5E1] bg-white overflow-auto max-h-[55vh] shadow-xs">
                  <table className="border-collapse text-xs w-full min-w-full font-mono">
                    <thead className="bg-[#F1F5F9] sticky top-0 z-10 select-none">
                      <tr>
                        {/* Corner header */}
                        <th className="w-12 p-1.5 border border-[#CBD5E1] bg-[#E2E8F0] text-center text-[10px] text-[#64748B] font-bold">
                          #
                        </th>
                        {/* Column headers (A, B, C...) */}
                        {Array.from({ length: Math.min(activeSheet.max_col || 10, 26) }).map((_, cIdx) => {
                          const colLetter = String.fromCharCode(65 + cIdx);
                          return (
                            <th
                              key={colLetter}
                              className="min-w-[90px] p-1.5 border border-[#CBD5E1] text-center text-[11px] text-[#475569] font-bold"
                            >
                              {colLetter}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.min(activeSheet.max_row || 20, 60) }).map((_, rIdx) => {
                        const rowNum = rIdx + 1;
                        const rowCells = activeSheet.grid[rowNum] || {};

                        return (
                          <tr key={rowNum} className="hover:bg-slate-50/80">
                            {/* Row number header */}
                            <td className="w-12 p-1 border border-[#CBD5E1] bg-[#F1F5F9] text-center text-[10px] text-[#64748B] font-bold select-none">
                              {rowNum}
                            </td>

                            {/* Cells in row */}
                            {Array.from({ length: Math.min(activeSheet.max_col || 10, 26) }).map(
                              (_, cIdx) => {
                                const colLetter = String.fromCharCode(65 + cIdx);
                                const cell = rowCells[colLetter];
                                const isSelected = selectedCell?.address === `${colLetter}${rowNum}`;
                                const hasFormula = Boolean(cell?.formula);

                                return (
                                  <td
                                    key={colLetter}
                                    onClick={() => {
                                      if (cell) {
                                        setSelectedCell({
                                          address: cell.address,
                                          value: cell.value,
                                          formula: cell.formula,
                                        });
                                      } else {
                                        setSelectedCell({
                                          address: `${colLetter}${rowNum}`,
                                          value: "",
                                          formula: null,
                                        });
                                      }
                                    }}
                                    className={`p-1.5 border border-[#E2E8F0] text-xs align-top cursor-pointer truncate max-w-[140px] transition-colors ${
                                      isSelected
                                        ? "bg-blue-100 ring-2 ring-[#2A4AA8] z-5 relative font-bold text-[#1E3576]"
                                        : hasFormula
                                        ? "bg-emerald-50/40 text-[#065F46]"
                                        : "text-[#1D2433]"
                                    }`}
                                    title={
                                      hasFormula
                                        ? `${cell?.address}: ${cell?.formula} (${cell?.value})`
                                        : cell?.value || ""
                                    }
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="truncate">{cell?.value || "\u00A0"}</span>
                                      {hasFormula && (
                                        <span className="text-[9px] font-bold text-[#0A6B0A] bg-emerald-100/80 px-1 rounded shrink-0">
                                          fx
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                );
                              }
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
