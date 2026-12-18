"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, type Editor, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Icon, type IconName } from "@/components/ui/icon";
import { MediaPickerDialog } from "./media";

/**
 * Editor artikel (Tiptap, headless) dengan toolbar sederhana untuk orang awam.
 * HTML hasilnya tetap dibersihkan lagi oleh API sebelum disimpan.
 */
export function RichTextEditor({
  value,
  onChange,
  disabled,
  invalid,
  labelledBy,
}: {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  labelledBy?: string;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: "rich-text min-h-80 px-4 py-3 focus:outline-none",
        ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--radius-control)] border bg-surface transition-colors focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-100",
        invalid ? "border-danger-600" : "border-line",
        disabled && "bg-canvas",
      )}
    >
      {editor && !disabled && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="Format teks" className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-line bg-canvas px-1.5 py-1">
      <ToolButton label="Judul bagian" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} text="H2" />
      <ToolButton label="Sub judul" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} text="H3" />
      <Divider />
      <ToolButton label="Tebal" icon="bold" active={state.bold} onClick={() => chain().toggleBold().run()} />
      <ToolButton label="Miring" icon="italic" active={state.italic} onClick={() => chain().toggleItalic().run()} />
      <ToolButton label="Garis bawah" icon="underline" active={state.underline} onClick={() => chain().toggleUnderline().run()} />
      <Divider />
      <ToolButton label="Daftar berpoin" icon="list" active={state.bullet} onClick={() => chain().toggleBulletList().run()} />
      <ToolButton label="Daftar bernomor" icon="listOrdered" active={state.ordered} onClick={() => chain().toggleOrderedList().run()} />
      <ToolButton label="Kutipan" icon="quote" active={state.quote} onClick={() => chain().toggleBlockquote().run()} />
      <ToolButton label="Garis pemisah" icon="minus" onClick={() => chain().setHorizontalRule().run()} />
      <Divider />
      <ToolButton label={state.link ? "Ubah tautan" : "Sisipkan tautan"} icon="link" active={state.link} onClick={() => setLinkOpen(true)} />
      <ToolButton label="Sisipkan gambar" icon="image" onClick={() => setImageOpen(true)} />
      <span className="ml-auto flex">
        <ToolButton label="Urungkan" icon="undo" disabled={!state.canUndo} onClick={() => chain().undo().run()} />
        <ToolButton label="Ulangi" icon="redo" disabled={!state.canRedo} onClick={() => chain().redo().run()} />
      </span>

      <LinkDialog open={linkOpen} editor={editor} onClose={() => setLinkOpen(false)} />
      <MediaPickerDialog
        open={imageOpen}
        onClose={() => setImageOpen(false)}
        onSelect={(media) =>
          chain()
            .setImage({ src: media.url, alt: media.alt_text ?? "" })
            .run()
        }
      />
    </div>
  );
}

function ToolButton({
  label,
  icon,
  text,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon?: IconName;
  text?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid h-8 min-w-8 cursor-pointer place-items-center rounded-md px-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 max-sm:h-9 max-sm:min-w-9",
        active ? "bg-surface text-brand-600 shadow-[var(--shadow-raised)]" : "text-ink-muted hover:bg-panel hover:text-ink",
      )}
    >
      {icon ? <Icon name={icon} className="h-4 w-4" /> : text}
    </button>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-line" />;
}

function LinkDialog({ open, editor, onClose }: { open: boolean; editor: Editor; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Tautan" description="Pilih teks dulu, lalu isi alamat tujuannya.">
      {open && <LinkForm editor={editor} onClose={onClose} />}
    </Dialog>
  );
}

function LinkForm({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = (editor.getAttributes("link").href as string | undefined) ?? "";
  const [href, setHref] = useState(current);

  function apply() {
    const url = href.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!url) chain.unsetLink().run();
    else chain.setLink({ href: /^(https?:|mailto:|tel:|\/)/.test(url) ? url : `https://${url}` }).run();
    onClose();
  }

  // Bukan <form>: editor berada di dalam form artikel, form bersarang akan ikut mengirim form artikel.
  return (
    <div className="space-y-4">
      <Field label="Alamat tautan" hint="Contoh: https://wa.me/6281234567890 atau /layanan/bor-sumur">
        {(props) => (
          <Input
            {...props}
            autoFocus
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
            }}
            placeholder="https://"
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        {current && (
          <Button
            type="button"
            variant="dangerGhost"
            className="mr-auto"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              onClose();
            }}
          >
            Hapus tautan
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button type="button" onClick={apply}>
          Pasang
        </Button>
      </div>
    </div>
  );
}
