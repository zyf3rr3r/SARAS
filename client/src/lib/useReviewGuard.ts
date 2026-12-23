import { useEffect } from "react";

// Keep the draft in this tab's React state. No assessment goes into browser storage.
export const discardReview = () => window.confirm("Discard your unsaved assessment changes?");

export function useReviewGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const original = location.href;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const leaving = (event: MouseEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          event.button !== 0 || !(event.target instanceof Element)) return;
      const link = event.target.closest("a");
      if (!link || !link.href || link.target === "_blank" || link.hasAttribute("download") ||
          link.origin !== location.origin || link.href === original) return;
      if (!discardReview()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else {
        window.removeEventListener("beforeunload", unload);
      }
    };
    const historyChange = (event: PopStateEvent) => {
      if (location.href !== original && !discardReview()) {
        event.stopImmediatePropagation();
        history.pushState(null, "", original);
      }
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("popstate", historyChange, true);
    document.addEventListener("click", leaving, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("popstate", historyChange, true);
      document.removeEventListener("click", leaving, true);
    };
  }, [dirty]);
}
