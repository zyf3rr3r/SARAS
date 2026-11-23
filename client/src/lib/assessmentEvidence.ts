import type { DeterministicCheck } from "@/api/services";

export interface AssessmentEvidence {
  label: string;
  detail: string;
  status: "passed" | "failed" | "warning" | "skipped" | "pending";
  time?: string;
}

export function getAssessmentEvidence(checks: DeterministicCheck[] = []): AssessmentEvidence[] {
  return checks.flatMap<AssessmentEvidence>((check) => {
    const details = check.details ?? {};
    const results = Array.isArray(details.results) ? details.results : [];
    const checkLabel = check.check_type.replace(/_/g, " ").trim() || "Recorded check";

    if (results.length > 0) {
      return results.map((result: unknown, index: number): AssessmentEvidence => {
        const row = result && typeof result === "object" ? result as Record<string, unknown> : {};
        const status = typeof row.passed === "boolean"
          ? row.passed ? "passed" : "failed"
          : "pending";
        return {
          label: typeof row.description === "string" && row.description.trim()
            ? row.description.trim()
            : `${checkLabel} test ${index + 1}`,
          detail: typeof row.error === "string" && row.error.trim()
            ? row.error.trim()
            : typeof row.message === "string" && row.message.trim()
              ? row.message.trim()
              : "No test details recorded.",
          status,
          time: typeof row.execution_time === "string" ? row.execution_time : undefined,
        };
      });
    }

    return [{
      label: checkLabel,
      detail: typeof details.message === "string" && details.message.trim()
        ? details.message.trim()
        : "No check details recorded.",
      status: check.status,
    }];
  });
}
