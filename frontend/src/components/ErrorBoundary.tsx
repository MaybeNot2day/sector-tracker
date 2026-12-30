import React from "react";

interface PanelErrorBoundaryProps {
  title: string;
  children: React.ReactNode;
}

interface PanelErrorBoundaryState {
  error: Error | null;
}

export class PanelErrorBoundary extends React.Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  state: PanelErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error(`[Broadsheet] Panel "${this.props.title}" crashed:`, error);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div className="panel">
          <div className="editorial-box">
            <h3>{this.props.title} failed to render</h3>
            <p className="neg" style={{ margin: "0 0 8px", fontSize: 11 }}>
              {this.state.error.message || "Unexpected rendering error"}
            </p>
            <button
              type="button"
              className="pill-btn active"
              onClick={() => this.setState({ error: null })}
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface WorkspaceErrorBoundaryProps {
  children: React.ReactNode;
}

interface WorkspaceErrorBoundaryState {
  error: Error | null;
}

export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  state: WorkspaceErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error("[Broadsheet] Workspace crashed:", error);
  }

  private handleReset = (): void => {
    try {
      localStorage.removeItem("broadsheet-active-desk-v1");
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith("broadsheet-layout-v1:")) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore storage errors and reload anyway.
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            background: "var(--bg-desk)",
            padding: 24,
          }}
        >
          <div className="editorial-box" style={{ maxWidth: 460 }}>
            <h3>Cross-Asset Broadsheet hit a rendering error</h3>
            <p className="neg" style={{ margin: "0 0 10px", fontSize: 11.5 }}>
              {this.state.error.message || "Unexpected workspace error"}
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="pill-btn active"
                onClick={this.handleReset}
              >
                Reset layout &amp; return to Front Page
              </button>
              <a href="/legacy" className="tool-btn">
                Open Legacy UI
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
