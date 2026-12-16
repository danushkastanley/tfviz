import { useCallback, useEffect, useMemo, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import type { Report } from "../report/schema.gen";
import type { ExploreConfig } from "../report/load";
import { indexReport, type ReportIndex, type ViewMode } from "../report/view";
import { Canvas } from "../graph/Canvas";
import { CanvasStateContext } from "../graph/canvasState";
import { ancestorGroups, selectionState } from "../graph/selection";
import { defaultCollapsed, type Structure } from "../graph/canvasModel";
import { layoutCanvas } from "../graph/layout";
import { Inspector } from "../inspector/Inspector";
import { presentChange } from "../theme/changes";
import { Header } from "./Header";
import { Navigator } from "./Navigator";
import { Footer } from "./Footer";
import { ReportIndexContext } from "./reportContext";
import { useReducedMotion, useThemePreference } from "./preferences";
import { formatLink, parseLink, writeLink } from "./deepLink";

/** Collapsed groups for a structure, with the path to a resource left open. */
function collapsedFor(index: ReportIndex, structure: Structure, resource: string | undefined): Set<string> {
  const collapsed = defaultCollapsed(index, structure);
  if (resource) for (const group of ancestorGroups(index, resource, structure)) collapsed.delete(group);
  return collapsed;
}

export function App({ report, explore }: { report: Report; explore?: ExploreConfig | undefined }) {
  const index = useMemo(() => indexReport(report), [report]);
  // A link to the report can open it on a resource, structure and view.
  const [linked] = useState(() => parseLink(window.location.hash, index));
  const [view, setView] = useState<ViewMode>(linked.view);
  const [structure, setStructure] = useState<Structure>(linked.structure);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => collapsedFor(index, linked.structure, linked.resource));
  const [selectedId, setSelectedId] = useState<string | undefined>(linked.resource);
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number }>();
  const [theme, setTheme] = useThemePreference("system");
  const [reducedMotion, setReducedMotion] = useReducedMotion();

  const layout = useMemo(() => layoutCanvas(index, view, structure, collapsed), [index, view, structure, collapsed]);
  const canvasState = useMemo(() => selectionState(index, selectedId, layout.lookup), [index, selectedId, layout]);
  const selected = selectedId ? index.resources.get(selectedId) : undefined;

  useEffect(() => {
    // Exposed for the performance budget checks in end-to-end tests.
    document.documentElement.dataset.layoutMs = layout.layoutMs.toFixed(1);
    document.documentElement.dataset.layoutNodes = String(layout.nodes.length);
  }, [layout]);

  const changeStructure = useCallback(
    (next: Structure) => {
      setStructure(next);
      setCollapsed(collapsedFor(index, next, selectedId));
    },
    [index, selectedId],
  );

  const toggleGroup = useCallback((groupId: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  // Selecting from the list expands any collapsed group on the way, then
  // brings the resource into view. Selection persists across views.
  const selectFromList = useCallback(
    (id: string) => {
      const path = ancestorGroups(index, id, structure);
      setCollapsed((prev) => (path.some((g) => prev.has(g)) ? new Set([...prev].filter((g) => !path.includes(g))) : prev));
      setSelectedId(id);
      setFocusRequest((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }));
    },
    [index, structure],
  );

  useEffect(() => {
    writeLink(formatLink({ resource: selectedId, structure, view }, index));
  }, [index, selectedId, structure, view]);

  useEffect(() => {
    // A fragment typed or pasted into the address bar is followed too.
    const follow = () => {
      const next = parseLink(window.location.hash, index);
      setView(next.view);
      setStructure(next.structure);
      setCollapsed((prev) => {
        const path = next.resource ? ancestorGroups(index, next.resource, next.structure) : [];
        return path.some((g) => prev.has(g)) ? new Set([...prev].filter((g) => !path.includes(g))) : prev;
      });
      setSelectedId(next.resource);
      if (next.resource) setFocusRequest((prev) => ({ id: next.resource as string, seq: (prev?.seq ?? 0) + 1 }));
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [index]);

  useEffect(() => {
    // Escape clears the selection, unless something nearer has used the key
    // or the viewer is typing.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.matches("input, select, textarea")) return;
      setSelectedId(undefined);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <ReportIndexContext.Provider value={index}>
      <div className={`app${reducedMotion ? " motion-reduced" : ""}`}>
        <Header
          report={report}
          view={view}
          onViewChange={setView}
          structure={structure}
          onStructureChange={changeStructure}
          theme={theme}
          onThemeChange={setTheme}
          explore={explore}
        />
        <Navigator index={index} selectedId={selectedId} onSelect={selectFromList} />
        <main className="canvas" aria-label="Diagram">
          <ReactFlowProvider>
            <CanvasStateContext.Provider value={canvasState}>
              <Canvas
                index={index}
                layout={layout}
                view={view}
                layoutKey={`${structure}-${view}`}
                focusRequest={focusRequest}
                reducedMotion={reducedMotion}
                onSelect={setSelectedId}
                onToggleGroup={toggleGroup}
              />
            </CanvasStateContext.Provider>
          </ReactFlowProvider>
        </main>
        {/* An explore address is a private local session, so it is not offered as a link. */}
        <Inspector index={index} resource={selected} linkable={!explore} onSelect={selectFromList} />
        <Footer report={report} reducedMotion={reducedMotion} onReducedMotionChange={setReducedMotion} />
        {/* Announces selection changes made on the canvas to screen readers. */}
        <p className="visually-hidden" role="status" aria-live="polite">
          {selected ? `Selected ${selected.label}, ${selected.type}, ${presentChange(selected.change.action).label}.` : ""}
        </p>
      </div>
    </ReportIndexContext.Provider>
  );
}
