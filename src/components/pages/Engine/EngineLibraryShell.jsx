import { useEffect, useRef } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useEngineRuleFull } from "../../../hooks/useEngineRuleFull";
import { useLibraryLocation } from "../../../hooks/useLibraryLocation";
import { engineRule } from "../../../lib/libraryLocation";
import { useMatchMedia } from "../../../hooks/useMatchMedia";
import { prefetchEngineExample } from "../../../utils/engineExampleUtils";
import { HudPresence } from "../../motion/HudMotion";
import { Dialog, DialogContent, DialogTitle } from "../../ui/dialog";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../../ui/resizable";
import LibraryLoadingShell from "./LibraryLoadingShell";
import EngineRuleDetailPane from "./EngineRuleDetailPane";
import RuleNotFound from "../../routes/RuleNotFound";
import EngineRulesTable from "./EngineRulesTable";
import { DEFAULT_RULE_ID } from "./engineLibraryUtils";
import { useEngineLibraryRules } from "./useEngineLibraryRules";

export default function EngineLibraryShell() {
  const { ruleId: paramRuleId } = useParams();
  const isMobile = useMatchMedia("(max-width: 899px)");
  const { query, hrefs, setDetailOpen } = useLibraryLocation();
  const { detailOpen } = query;

  const library = useEngineLibraryRules(query);
  const { populatedRules, filteredRules, findRuleBySlug, wcagLevels, wcagCriteriaIds } = library;

  const selectedRuleId = paramRuleId || DEFAULT_RULE_ID;
  const indexRule = findRuleBySlug(selectedRuleId);
  const { rule: selectedRule } = useEngineRuleFull(selectedRuleId);

  const detailRule =
    selectedRule &&
    (selectedRule.kebabId === selectedRuleId || selectedRule.id === selectedRuleId)
      ? selectedRule
      : indexRule;

  // Desktop panel focus: opening moves focus into the panel, closing returns it to
  // the toggle. Not on first render (deep links keep focus where the page puts it).
  // The mobile sheet is a Radix dialog, which manages its own focus.
  const toggleRef = useRef(null);
  const paneRef = useRef(null);
  const prevDetailOpen = useRef(detailOpen);
  useEffect(() => {
    const was = prevDetailOpen.current;
    prevDetailOpen.current = detailOpen;
    if (was === detailOpen || isMobile) return undefined;
    if (!detailOpen) {
      toggleRef.current?.focus();
      return undefined;
    }
    const frame = requestAnimationFrame(() => paneRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [detailOpen, isMobile]);

  useEffect(() => {
    if (!selectedRuleId || typeof window === "undefined") return undefined;
    const run = () => prefetchEngineExample(selectedRuleId, "success");
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(run, 400);
    return () => clearTimeout(timer);
  }, [selectedRuleId]);

  if (!paramRuleId) {
    return <Navigate to={hrefs.rule(engineRule(DEFAULT_RULE_ID))} replace />;
  }

  if (library.loading) {
    return <LibraryLoadingShell />;
  }

  if (!indexRule) {
    return <RuleNotFound ruleId={paramRuleId} />;
  }

  const showDetailPanel = !isMobile && detailOpen;

  return (
    <>
      <ResizablePanelGroup
        autoSaveId="raiden-engine-library-panels"
        direction="horizontal"
        className="h-full min-h-0 w-full flex-1"
      >
        <ResizablePanel id="rules-list" order={1} defaultSize={showDetailPanel ? 58 : 100} minSize={35}>
          <EngineRulesTable
            layout="compact"
            filteredRules={filteredRules}
            populatedCount={populatedRules.length}
            selectedRuleId={selectedRuleId}
            wcagLevels={wcagLevels}
            wcagCriteriaIds={wcagCriteriaIds}
            loading={library.loading}
            detailOpen={detailOpen}
            onToggleDetail={() => setDetailOpen(!detailOpen)}
            toggleRef={toggleRef}
          />
        </ResizablePanel>

        {showDetailPanel ? (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel id="rule-detail" order={2} defaultSize={42} minSize={28} maxSize={55}>
              <div
                className="flex h-full min-h-0 flex-col overflow-hidden border-l border-border bg-shell-elevated"
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !event.defaultPrevented) {
                    event.preventDefault();
                    setDetailOpen(false);
                  }
                }}
              >
                <HudPresence presenceKey={selectedRuleId} variant="slideX" transitionPreset="detail">
                  <EngineRuleDetailPane
                    rule={detailRule}
                    collapsed={false}
                    onToggleCollapse={() => setDetailOpen(false)}
                    side="right"
                    focusRef={paneRef}
                  />
                </HudPresence>
              </div>
            </ResizablePanel>
          </>
        ) : null}
      </ResizablePanelGroup>

      <Dialog open={isMobile && detailOpen} onOpenChange={(open) => (open ? null : setDetailOpen(false))}>
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="bottom-0 left-0 top-auto max-h-[82vh] w-full translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-t-xl border-x-0 border-b-0 p-0"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            toggleRef.current?.focus();
          }}
        >
          <DialogTitle className="sr-only">Rule description</DialogTitle>
          <EngineRuleDetailPane
            rule={detailRule}
            collapsed={false}
            onToggleCollapse={() => setDetailOpen(false)}
            compact
            side="right"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
