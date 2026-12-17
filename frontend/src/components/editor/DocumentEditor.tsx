import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import { EditorContent, useEditor } from "@tiptap/react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type * as Y from "yjs";
import { EditorToolbar } from "./EditorToolbar";
import { editorExtensions } from "./editor-extensions";

export function DocumentEditor({
  document,
  provider,
  user,
  editable,
}: {
  document: Y.Doc;
  provider: HocuspocusProvider;
  user: { name: string; color: string };
  editable: boolean;
}) {
  const editor = useEditor({
    extensions: [
      ...editorExtensions,
      Collaboration.configure({ document, field: "default" }),
      CollaborationCaret.configure({ provider, user }),
    ],
    editable,
    editorProps: {
      attributes: {
        class: "focus:outline-none",
        "aria-label": "Document content",
      },
    },
    enableContentCheck: true,
  });

  if (!editor)
    return <div className="h-96 animate-pulse rounded-2xl bg-white" />;
  return (
    <>
      {editable && <EditorToolbar editor={editor} />}
      <div className="editor-content mx-auto my-8 min-h-[70vh] w-full max-w-[850px] border border-line bg-white shadow-[0_8px_35px_rgba(32,48,38,0.08)]">
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
