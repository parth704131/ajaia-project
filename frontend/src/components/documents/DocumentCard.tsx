import { ArrowUpRight, FileText, Trash2, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { DocumentCard as DocumentCardType } from "../../types/api.types";

export function DocumentCard({ document, shared = false, onRequestDelete }: {
  document: DocumentCardType;
  shared?: boolean;
  onRequestDelete?: (document: DocumentCardType) => void;
}) {
  const date = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(document.updatedAt));

  return (
    <article className="group relative rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(23,32,27,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#bdcbbf] hover:shadow-[0_12px_30px_rgba(31,56,42,0.09)]">
      <Link
        to={`/documents/${document.id}`}
        className="flex min-h-36 flex-col justify-between p-5 text-inherit no-underline"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-moss-100 text-moss-700 transition group-hover:bg-moss-700 group-hover:text-white">
            <FileText size={21} strokeWidth={1.9} />
          </span>
          <span className="grid size-8 place-items-center rounded-full text-ink-500 opacity-0 transition group-hover:bg-canvas group-hover:opacity-100">
            <ArrowUpRight size={16} />
          </span>
        </div>

        <div className="mt-5 min-w-0 pr-9">
          <h3 className="truncate text-lg font-bold tracking-[-0.025em]">
            {document.title}
          </h3>
          <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-ink-500">
            {shared && <Users size={13} className="shrink-0" />}
            <span className="truncate">
              {shared ? `Shared by ${document.ownerName}` : `Updated ${date}`}
            </span>
            {shared && <span className="shrink-0 text-[#a6afa9]">·</span>}
            {shared && <span className="shrink-0">{date}</span>}
          </div>
        </div>
      </Link>

      {onRequestDelete && (
        <button
          type="button"
          onClick={() => onRequestDelete(document)}
          aria-label={`Delete ${document.title}`}
          title="Delete document"
          className="absolute bottom-4 right-4 grid size-8 place-items-center rounded-lg text-ink-500 opacity-60 transition hover:bg-red-50 hover:text-red-700 hover:opacity-100 focus-visible:bg-red-50 focus-visible:text-red-700 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
        >
          <Trash2 size={15} />
        </button>
      )}
    </article>
  );
}
