import React, { useEffect, useState } from "react";
import { fetchJson } from "../api/client";
import { fmtShortDate } from "../utils/format";
import { MarkdownView } from "../utils/markdown";

interface ReportMeta {
  id: number;
  slug: string;
  date?: string;
  report_date?: string;
  title: string;
  preview?: string;
}

interface ReportDetail extends ReportMeta {
  body: string;
}

interface ReportsListResponse {
  reports?: ReportMeta[];
  items?: ReportMeta[];
}

export function ReportsPanel(): React.ReactElement {
  const [list, setList] = useState<ReportMeta[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    fetchJson<ReportsListResponse>("/api/reports?limit=50", ac.signal)
      .then((res) => {
        const items = res.reports ?? res.items ?? [];
        setList(items);
        if (items.length && selectedId === null) setSelectedId(items[0].id);
      })
      .catch((err) => {
        if (!ac.signal.aborted) setError(String(err));
      });
    return () => ac.abort();
  }, []);

  useEffect(() => {
    if (selectedId === null) return;
    const ac = new AbortController();
    fetchJson<ReportDetail>(`/api/reports/${selectedId}`, ac.signal)
      .then((res) => setDetail(res))
      .catch(() => setDetail(null));
    return () => ac.abort();
  }, [selectedId]);

  return (
    <div className="panel">
      <div className="split-two">
        <div className="reports-sidebar">
          <div style={{ padding: "5px 8px", borderBottom: "1px solid var(--rule)", fontSize: 10, fontWeight: 600, color: "var(--ink-2)" }}>
            EDITION ARCHIVE ({list.length})
          </div>
          {error && !list.length && <div className="panel-empty neg">{error}</div>}
          {list.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`report-list-item ${item.id === selectedId ? "active" : ""}`}
              onClick={() => setSelectedId(item.id)}
            >
              <div style={{ fontSize: 10, color: "var(--ink-3)" }}>
                {fmtShortDate(item.date ?? item.report_date)} · {item.slug}
              </div>
              <div style={{ fontFamily: "var(--font-sans)", fontWeight: 500, fontSize: 11.5, marginTop: 1 }}>
                {item.title}
              </div>
            </button>
          ))}
        </div>

        <div className="reports-article">
          {!detail ? (
            <div className="panel-empty">Select a brief from the archive to read.</div>
          ) : (
            <>
              <div style={{ borderBottom: "1px solid var(--rule-strong)", paddingBottom: 6, marginBottom: 10 }}>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--ink-3)", textTransform: "uppercase" }}>
                  {detail.date ?? detail.report_date} · {detail.slug}
                </div>
                <h1 style={{ fontFamily: "var(--font-sans)", fontSize: 18, margin: "2px 0 0", letterSpacing: "-0.02em" }}>
                  {detail.title}
                </h1>
              </div>
              <MarkdownView body={detail.body} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
