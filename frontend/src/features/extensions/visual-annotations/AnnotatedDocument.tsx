import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { createPortal } from "react-dom";
import { DocxViewer } from "../../evaluation/components/DocxViewer";
import { apiRequest } from "../../../services/http";
import "./annotations.css";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Note {
  id?: string;
  page_number: number;
  bounding_box: Box;
  annotation_text: string;
  severity: "minor" | "medium" | "major";
}
const labels = { minor: "Menor", medium: "Moderada", major: "Crítica" };
import { endpoint, reportUrl } from "./routes";

function DocumentAnnotationCanvas({
  notes,
  draw,
  onDraw,
}: {
  notes: Note[];
  draw: boolean;
  onDraw: (box: Box) => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<Box | null>(null);
  function point(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const percent = (v: number) => Math.min(100, Math.max(0, v * 100));
    return {
      x: percent((e.clientX - r.left) / r.width),
      y: percent((e.clientY - r.top) / r.height),
    };
  }
  function region(e: PointerEvent<HTMLDivElement>) {
    if (!start.current) return null;
    const a = start.current,
      b = point(e);
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(a.x - b.x),
      height: Math.abs(a.y - b.y),
    };
  }
  return (
    <div
      className={"annotation-layer" + (draw ? " drawing" : "")}
      onPointerDown={(e) => {
        if (!draw || e.button !== 0 || !e.isPrimary) return;
        start.current = point(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current) setPreview(region(e));
      }}
      onPointerCancel={() => {
        start.current = null;
        setPreview(null);
      }}
      onPointerUp={(e) => {
        const box = region(e);
        start.current = null;
        setPreview(null);
        if (box && box.width >= 0.25 && box.height >= 0.25) onDraw(box);
      }}
    >
      {[
        ...notes,
        ...(preview
          ? [
              {
                id: "preview",
                bounding_box: preview,
                severity: "medium",
                annotation_text: "",
              },
            ]
          : []),
      ].map((n, i) => {
        const b = n.bounding_box;
        return (
          <span
            key={n.id ?? "draft"}
            className={"annotation-box " + n.severity}
            title={n.annotation_text}
            style={{
              left: b.x + "%",
              top: b.y + "%",
              width: b.width + "%",
              height: b.height + "%",
            }}
          >
            {i + 1}
          </span>
        );
      })}
    </div>
  );
}

export function AnnotatedDocument({
  url,
  id,
  closed,
  title = "Documento revisado",
  onPending,
}: {
  url: string;
  id: string;
  closed: boolean;
  title?: string;
  onPending?: (pending: boolean) => void;
}) {
  const [pages, setPages] = useState<HTMLElement[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [visible, show] = useState(true);
  const [draw, setDraw] = useState(false);
  const [draft, edit] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = endpoint(id);
  useEffect(() => {
    let active = true;
    apiRequest<Note[]>(base)
      .then((rows) => {
        if (active) {
          setNotes(rows);
          setReady(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [base]);
  useEffect(() => {
    onPending?.(Boolean(draft || busy || draw));
    return () => onPending?.(false);
  }, [draft, busy, draw, onPending]);
  async function save(note: Note, remove = false) {
    setBusy(true);
    setError("");
    try {
      setNotes(
        await apiRequest<Note[]>(base + (note.id ? "/" + note.id : ""), {
          method: remove ? "DELETE" : note.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: remove ? undefined : JSON.stringify(note),
        }),
      );
      edit(null);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo guardar la observación",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="annotation-view">
      <div className="annotation-tools">
        <button
          onClick={() => {
            show(!visible);
            setDraw(false);
          }}
        >
          {visible ? "Ocultar" : "Mostrar"} marcas
        </button>
        {!closed && (
          <button
            disabled={!ready || !!draft || busy}
            aria-pressed={draw}
            onClick={() => {
              setDraw(!draw);
              show(true);
            }}
          >
            {draw ? "Cancelar marcado" : "Marcar región"}
          </button>
        )}
        {closed && <button disabled={!ready || !pages.length || busy} onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const { downloadMarkedReport } = await import("./downloadMarkedReport");
            await downloadMarkedReport(pages, notes, title);
          } catch (e) {
            setError(e instanceof Error ? e.message : "No se pudo crear el informe.");
          } finally { setBusy(false); }
        }}>{busy ? "Preparando Word…" : "Descargar Word con marcas"}</button>}
        {closed && <a href={reportUrl(id)}>Descargar resumen de texto</a>}
        {draw && <span>Arrastra sobre la página para marcar una región.</span>}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="annotation-workspace">
        <DocxViewer url={url} onPages={setPages} />
        <details
          className="annotation-inspector"
          open={closed || draft ? true : undefined}
        >
          <summary>Observaciones ({notes.length})</summary>
          {notes.map((n) => (
            <article key={n.id}>
              <strong>
                Pág. {n.page_number} · {labels[n.severity]}
              </strong>
              <p>{n.annotation_text}</p>
              <button
                onClick={() =>
                  pages[n.page_number - 1]?.scrollIntoView({ block: "center" })
                }
              >
                Ver página
              </button>
              {!closed && (
                <button
                  disabled={!!draft || busy}
                  onClick={() => {
                    setDraw(false);
                    edit({ ...n });
                  }}
                >
                  Editar
                </button>
              )}
            </article>
          ))}
          {draft && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save(draft);
              }}
            >
              <strong>Página {draft.page_number}</strong>
              <label>
                Nivel
                <select
                  value={draft.severity}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      severity: e.target.value as Note["severity"],
                    })
                  }
                >
                  {Object.entries(labels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Observación
                <textarea
                  autoFocus
                  maxLength={4000}
                  required
                  value={draft.annotation_text}
                  onChange={(e) =>
                    edit({ ...draft, annotation_text: e.target.value })
                  }
                />
              </label>
              <button disabled={busy || !draft.annotation_text.trim()}>
                Guardar observación
              </button>
              <button type="button" disabled={busy} onClick={() => edit(null)}>
                Cancelar
              </button>
              {draft.id && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save(draft, true)}
                >
                  Eliminar
                </button>
              )}
            </form>
          )}
        </details>
      </div>
      {visible &&
        pages.map((page, i) =>
          createPortal(
            <DocumentAnnotationCanvas
              notes={[
                ...notes.filter((n) => n.page_number === i + 1),
                ...(draft && !draft.id && draft.page_number === i + 1
                  ? [draft]
                  : []),
              ]}
              draw={draw && !closed}
              onDraw={(box) => {
                setDraw(false);
                edit({
                  page_number: i + 1,
                  bounding_box: box,
                  severity: "medium",
                  annotation_text: "",
                });
              }}
            />,
            page,
            i,
          ),
        )}
    </div>
  );
}
