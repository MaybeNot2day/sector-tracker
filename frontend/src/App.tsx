import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  DockviewReact,
  type DockviewReadyEvent,
  type IDockviewPanelProps,
} from "dockview-react";
import type { DockviewApi, SerializedDockview } from "dockview-core";
import { CommandPalette } from "./components/CommandPalette";
import { PanelErrorBoundary, WorkspaceErrorBoundary } from "./components/ErrorBoundary";
import { TopBar } from "./components/TopBar";
import { applyDeskPreset, type DeskId } from "./layout/presets";
import { AiTechPanel } from "./panels/AiTechPanel";
import { CatalystsPanel } from "./panels/CatalystsPanel";
import { ChartPanel } from "./panels/ChartPanel";
import { DailyPulsePanel } from "./panels/DailyPulsePanel";
import { DeribitGexPanel } from "./panels/DeribitGexPanel";
import { EarningsPanel } from "./panels/EarningsPanel";
import { EquityOptionsPanel } from "./panels/EquityOptionsPanel";
import { EtfFlowsPanel } from "./panels/EtfFlowsPanel";
import { FringePanel } from "./panels/FringePanel";
import { MacroDetailPanel } from "./panels/MacroInspectorCard";
import { MacroMatrixPanel } from "./panels/MacroMatrixPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { NewsWirePanel } from "./panels/NewsWirePanel";
import { OptionsCalendarPanel } from "./panels/OptionsCalendarPanel";
import { RatesBreadthPanel } from "./panels/RatesBreadthPanel";
import { ReportsPanel } from "./panels/ReportsPanel";
import { SocialPulsePanel } from "./panels/SocialPulsePanel";
import { BoardProvider, PANEL_TITLES, useBoard } from "./state/BoardContext";
import type { PanelId } from "./types";

const ACTIVE_DESK_KEY = "broadsheet-active-desk-v1";
const LAYOUT_PREFIX = "broadsheet-layout-v2:";

function withErrorBoundary<P extends object>(
  Comp: React.FunctionComponent<P>,
  title: string,
): React.FunctionComponent<P> {
  const Wrapped: React.FunctionComponent<P> = (props) => (
    <PanelErrorBoundary title={title}>
      <Comp {...props} />
    </PanelErrorBoundary>
  );
  Wrapped.displayName = `Safe(${title})`;
  return Wrapped;
}

const COMPONENTS: Record<PanelId, React.FunctionComponent<IDockviewPanelProps<any>>> = {
  "daily-pulse": withErrorBoundary(DailyPulsePanel, PANEL_TITLES["daily-pulse"]),
  markets: withErrorBoundary(MarketsPanel, PANEL_TITLES.markets),
  chart: withErrorBoundary(ChartPanel, PANEL_TITLES.chart),
  macro: withErrorBoundary(MacroMatrixPanel, PANEL_TITLES.macro),
  "macro-detail": withErrorBoundary(MacroDetailPanel, PANEL_TITLES["macro-detail"]),
  "etf-flows": withErrorBoundary(EtfFlowsPanel, PANEL_TITLES["etf-flows"]),
  "deribit-gex": withErrorBoundary(DeribitGexPanel, PANEL_TITLES["deribit-gex"]),
  "options-calendar": withErrorBoundary(OptionsCalendarPanel, PANEL_TITLES["options-calendar"]),
  "equity-options": withErrorBoundary(EquityOptionsPanel, PANEL_TITLES["equity-options"]),
  catalysts: withErrorBoundary(CatalystsPanel, PANEL_TITLES.catalysts),
  news: withErrorBoundary(NewsWirePanel, PANEL_TITLES.news),
  "social-pulse": withErrorBoundary(SocialPulsePanel, PANEL_TITLES["social-pulse"]),
  reports: withErrorBoundary(ReportsPanel, PANEL_TITLES.reports),
  fringe: withErrorBoundary(FringePanel, PANEL_TITLES.fringe),
  earnings: withErrorBoundary(EarningsPanel, PANEL_TITLES.earnings),
  "ai-tech": withErrorBoundary(AiTechPanel, PANEL_TITLES["ai-tech"]),
  "rates-breadth": withErrorBoundary(RatesBreadthPanel, PANEL_TITLES["rates-breadth"]),
};

function readSavedLayout(desk: DeskId): SerializedDockview | null {
  try {
    const raw = localStorage.getItem(`${LAYOUT_PREFIX}${desk}`);
    if (!raw) return null;
    return JSON.parse(raw) as SerializedDockview;
  } catch {
    return null;
  }
}

function saveLayout(desk: DeskId, api: DockviewApi): void {
  try {
    localStorage.setItem(`${LAYOUT_PREFIX}${desk}`, JSON.stringify(api.toJSON()));
  } catch {
    // Ignore storage quota errors.
  }
}

function BroadsheetWorkspace(): React.ReactElement {
  const { dockApiRef } = useBoard();
  const [desk, setDesk] = useState<DeskId>(() => {
    const stored = localStorage.getItem(ACTIVE_DESK_KEY);
    if (
      stored === "front-page" ||
      stored === "flows-vol" ||
      stored === "ai-tech" ||
      stored === "desk-research"
    ) {
      return stored;
    }
    return "front-page";
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const deskRef = useRef<DeskId>(desk);
  const restoringRef = useRef(false);

  useEffect(() => {
    deskRef.current = desk;
    localStorage.setItem(ACTIVE_DESK_KEY, desk);
  }, [desk]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadDesk = useCallback((api: DockviewApi, nextDesk: DeskId, forcePreset = false) => {
    restoringRef.current = true;
    try {
      const saved = forcePreset ? null : readSavedLayout(nextDesk);
      if (saved) {
        api.fromJSON(saved);
      } else {
        applyDeskPreset(api, nextDesk);
        saveLayout(nextDesk, api);
      }
    } catch {
      applyDeskPreset(api, nextDesk);
      saveLayout(nextDesk, api);
    } finally {
      window.setTimeout(() => {
        restoringRef.current = false;
      }, 60);
    }
  }, []);

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      dockApiRef.current = event.api;
      loadDesk(event.api, deskRef.current);
      event.api.onDidLayoutChange(() => {
        if (restoringRef.current) return;
        saveLayout(deskRef.current, event.api);
      });
    },
    [dockApiRef, loadDesk],
  );

  const handleSelectDesk = useCallback(
    (nextDesk: DeskId) => {
      const api = dockApiRef.current;
      if (api) saveLayout(deskRef.current, api);
      setDesk(nextDesk);
      deskRef.current = nextDesk;
      if (api) loadDesk(api, nextDesk);
    },
    [dockApiRef, loadDesk],
  );

  const handleResetDesk = useCallback(() => {
    const api = dockApiRef.current;
    if (!api) return;
    localStorage.removeItem(`${LAYOUT_PREFIX}${deskRef.current}`);
    loadDesk(api, deskRef.current, true);
  }, [dockApiRef, loadDesk]);

  return (
    <div className="app-shell">
      <TopBar
        desk={desk}
        onSelectDesk={handleSelectDesk}
        onResetDesk={handleResetDesk}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <main className="workspace-host">
        <div className="dockview-mount">
          <DockviewReact
            components={COMPONENTS}
            onReady={onReady}
            className="dockview-theme-paper"
          />
        </div>
      </main>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectDesk={handleSelectDesk}
      />
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <WorkspaceErrorBoundary>
      <BoardProvider>
        <BroadsheetWorkspace />
      </BoardProvider>
    </WorkspaceErrorBoundary>
  );
}
