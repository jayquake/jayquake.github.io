import { ArrowLeft, Search } from "lucide-react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import { useLibraryLocation } from "../../hooks/useLibraryLocation";
import { DEFAULT_QUERY, homeHref } from "../../lib/libraryLocation";
import { isCriteriaPath } from "../../routes/criteriaPathUtils";
import { buttonClass } from "../ui/button";

/**
 * Shown instead of a silent redirect (engine) or a blank page (legacy) when a URL
 * names no known rule. Engine paths and criteria paths read as "Rule not found";
 * anything else as "Page not found".
 */
export default function RuleNotFound({ ruleId }) {
  const { pathname } = useLocation();
  const { hrefs } = useLibraryLocation();
  const isRule = Boolean(ruleId) || pathname.startsWith("/engine/") || isCriteriaPath(pathname);
  const term = ruleId || pathname.split("/").filter(Boolean).pop() || "";

  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-10 sm:px-6">
      <div className="border border-border bg-shell-panel p-6" role="alert">
        <p className="mb-2 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-foreground-accent">
          404
        </p>
        <h1 className="m-0 font-['Rajdhani',sans-serif] text-xl font-bold uppercase tracking-[0.1em] text-foreground">
          {isRule ? "Rule not found" : "Page not found"}
        </h1>
        <p className="mt-2 text-sm text-foreground-secondary">
          Nothing in the library matches <code className="font-mono text-foreground">{pathname}</code>. It may have been
          renamed or retired.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <RouterLink to={hrefs.home()} className={buttonClass({ variant: "default" })}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to the rules library
          </RouterLink>
          {term ? (
            <RouterLink to={homeHref({ ...DEFAULT_QUERY, q: term })} className={buttonClass()}>
              <Search className="size-4" aria-hidden="true" />
              Search for “{term}”
            </RouterLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}
