import { useEffect, useState } from "react";

const EMPTY = [];
let manifestPromise = null;

function loadManifest() {
  if (!manifestPromise) {
    const base = process.env.PUBLIC_URL || "";
    manifestPromise = fetch(`${base}/fixtures/engine/extended-manifest.json`)
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}));
  }
  return manifestPromise;
}

/**
 * Extended atomic cases for a rule (see test/atomic-extended), as `{ filename, fixture }`
 * entries that useResolvedHtmlExamples can fetch. Failure pages get fail cases, success pages pass cases.
 * @param {string} ruleId
 * @param {"success"|"failure"} variant
 */
export function useExtendedExamples(ruleId, variant) {
  const [examples, setExamples] = useState(EMPTY);

  useEffect(() => {
    let cancelled = false;
    loadManifest().then((manifest) => {
      if (cancelled) return;
      const cases = manifest?.[ruleId]?.[variant === "success" ? "pass" : "fail"] || EMPTY;
      setExamples(
        cases.length
          ? cases.map((c) => ({ filename: `Extended: ${c.title}`, fixture: c.fixture }))
          : EMPTY
      );
    });
    return () => {
      cancelled = true;
    };
  }, [ruleId, variant]);

  return examples;
}
