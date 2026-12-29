import type { AddPanelPositionOptions, DockviewApi } from "dockview-core";
import { PANEL_TITLES } from "../state/BoardContext";
import type { PanelId } from "../types";

export type DeskId = "front-page" | "flows-vol" | "ai-tech" | "desk-research";

export const DESK_LIST: Array<{ id: DeskId; label: string }> = [
  { id: "front-page", label: "Front Page" },
  { id: "flows-vol", label: "Flows & Vol" },
  { id: "ai-tech", label: "AI & Tech" },
  { id: "desk-research", label: "Desk & Research" },
];

export const LAUNCHABLE_PANELS: PanelId[] = [
  "markets",
  "chart",
  "macro",
  "etf-flows",
  "deribit-gex",
  "options-calendar",
  "equity-options",
  "catalysts",
  "news",
  "social-pulse",
  "reports",
  "fringe",
  "earnings",
  "ai-tech",
  "rates-breadth",
];

interface AddPresetOptions {
  position?: AddPanelPositionOptions;
  inactive?: boolean;
  initialWidth?: number;
  initialHeight?: number;
}

function add(api: DockviewApi, id: PanelId, options: AddPresetOptions = {}) {
  return api.addPanel({
    id,
    component: id,
    title: PANEL_TITLES[id],
    ...options,
  });
}

export function applyDeskPreset(api: DockviewApi, desk: DeskId): void {
  api.clear();
  const totalW = Math.max(1000, window.innerWidth - 16);
  const totalH = Math.max(600, window.innerHeight - 48);

  if (desk === "front-page") {
    const markets = add(api, "markets", {
      initialWidth: Math.round(totalW * 0.25),
    });
    const chart = add(api, "chart", {
      position: { referencePanel: markets, direction: "right" },
      initialWidth: Math.round(totalW * 0.43),
      initialHeight: Math.round(totalH * 0.62),
    });
    add(api, "reports", {
      position: { referencePanel: chart, direction: "within" },
      inactive: true,
    });
    const macro = add(api, "macro", {
      position: { referencePanel: chart, direction: "right" },
      initialWidth: Math.round(totalW * 0.32),
    });
    const catalysts = add(api, "catalysts", {
      position: { referencePanel: chart, direction: "below" },
      initialHeight: Math.round(totalH * 0.38),
    });
    add(api, "news", {
      position: { referencePanel: catalysts, direction: "within" },
      inactive: true,
    });
    add(api, "social-pulse", {
      position: { referencePanel: catalysts, direction: "within" },
      inactive: true,
    });
    void macro;
    return;
  }

  if (desk === "flows-vol") {
    const etf = add(api, "etf-flows", {
      initialWidth: Math.round(totalW * 0.33),
      initialHeight: Math.round(totalH * 0.56),
    });
    add(api, "options-calendar", {
      position: { referencePanel: etf, direction: "below" },
      initialHeight: Math.round(totalH * 0.44),
    });
    const chart = add(api, "chart", {
      position: { referencePanel: etf, direction: "right" },
      initialWidth: Math.round(totalW * 0.34),
    });
    const deribit = add(api, "deribit-gex", {
      position: { referencePanel: chart, direction: "right" },
      initialWidth: Math.round(totalW * 0.33),
    });
    add(api, "equity-options", {
      position: { referencePanel: deribit, direction: "within" },
      inactive: true,
    });
    return;
  }

  if (desk === "ai-tech") {
    const ai = add(api, "ai-tech", {
      initialWidth: Math.round(totalW * 0.55),
    });
    const earnings = add(api, "earnings", {
      position: { referencePanel: ai, direction: "right" },
      initialWidth: Math.round(totalW * 0.45),
      initialHeight: Math.round(totalH * 0.48),
    });
    add(api, "rates-breadth", {
      position: { referencePanel: earnings, direction: "within" },
      inactive: true,
    });
    add(api, "chart", {
      position: { referencePanel: earnings, direction: "below" },
      initialHeight: Math.round(totalH * 0.52),
    });
    return;
  }

  // desk-research
  const reports = add(api, "reports", {
    initialWidth: Math.round(totalW * 0.42),
  });
  const fringe = add(api, "fringe", {
    position: { referencePanel: reports, direction: "right" },
    initialWidth: Math.round(totalW * 0.30),
  });
  const social = add(api, "social-pulse", {
    position: { referencePanel: fringe, direction: "right" },
    initialWidth: Math.round(totalW * 0.28),
    initialHeight: Math.round(totalH * 0.50),
  });
  add(api, "news", {
    position: { referencePanel: social, direction: "below" },
    initialHeight: Math.round(totalH * 0.50),
  });
}
