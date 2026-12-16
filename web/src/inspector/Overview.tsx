import type { CheckResult, OutputChange, PlanDetails, Report } from "../report/schema.gen";
import { toolName } from "../report/view";

const OUTPUT_LABEL: Record<OutputChange["action"], string> = {
  create: "Added",
  update: "Changed",
  delete: "Removed",
  unsupported: "Changed in a way tfviz does not recognise",
};

const CHECK_KIND: Record<CheckResult["kind"], string> = {
  resource: "Resource condition",
  output: "Output condition",
  check: "Check block",
  variable: "Variable validation",
  other: "Condition",
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Shown while nothing is selected: what the report says beyond its
 * resources. Output values and check messages are never in a report, so
 * only names and results appear here.
 */
export function Overview({ report }: { report: Report }) {
  const { plan, warnings } = report;
  return (
    <aside className="inspector" aria-label="Inspector">
      <h2 className="overview__title">Overview</h2>
      {warnings.length > 0 && (
        <section aria-labelledby="overview-notes">
          <h3 id="overview-notes">Things to know</h3>
          <ul className="overview__notes">
            {warnings.map((w, i) => (
              <li key={`${w.code}-${i}`}>{w.message}</li>
            ))}
          </ul>
        </section>
      )}
      {plan && <PlanOverview plan={plan} report={report} />}
      <p className="inspector-empty overview__hint">Select a resource to see its details, changes and relationships.</p>
    </aside>
  );
}

function PlanOverview({ plan, report }: { plan: PlanDetails; report: Report }) {
  const tool = toolName(report);
  const marked = report.resources.filter((r) => r.change.annotations?.some((a) => a.startsWith("drift_"))).length;
  const outputs = plan.outputs.length + (plan.outputs_omitted ?? 0);
  const { checks } = plan;
  const checked = checks.pass + checks.fail + checks.error + checks.unknown;
  return (
    <>
      {plan.drifted > 0 && (
        <section aria-labelledby="overview-drift">
          <h3 id="overview-drift">Changed outside {tool}</h3>
          <p className="overview__text">
            {count(plan.drifted, "resource has", "resources have")} changed since the last apply.{" "}
            {marked === plan.drifted
              ? "Each is marked Drift in the list."
              : `${count(marked, "is", "are")} part of this plan and marked Drift in the list.`}
          </p>
        </section>
      )}
      {(outputs > 0 || plan.outputs_unchanged > 0) && (
        <section aria-labelledby="overview-outputs">
          <h3 id="overview-outputs">Outputs</h3>
          {outputs === 0 ? (
            <p className="overview__text">No outputs change.</p>
          ) : (
            <ul className="overview__list">
              {plan.outputs.map((o) => (
                <li key={o.name}>
                  <code>{o.name}</code>
                  <span>
                    {OUTPUT_LABEL[o.action]}
                    {o.sensitive && " · sensitive"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="inspector-hint overview__foot">
            {(plan.outputs_omitted ?? 0) > 0 && `${count(plan.outputs_omitted ?? 0, "more output changes", "more outputs change")}. `}
            {plan.outputs_unchanged > 0 && `${count(plan.outputs_unchanged, "output is", "outputs are")} unchanged. `}
            Output values are never read into a report.
          </p>
        </section>
      )}
      {checked > 0 && (
        <section aria-labelledby="overview-checks">
          <h3 id="overview-checks">Checks</h3>
          <p className="overview__text">
            {[
              checks.fail > 0 && `${checks.fail} failed`,
              checks.error > 0 && `${checks.error} could not be evaluated`,
              checks.pass > 0 && `${checks.pass} passed`,
              checks.unknown > 0 && `${checks.unknown} known after apply`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {checks.failing.length > 0 && (
            <ul className="overview__list">
              {checks.failing.map((c) => (
                <li key={`${c.kind}-${c.address}`}>
                  <code>{c.address}</code>
                  <span>
                    {CHECK_KIND[c.kind]} · {c.status === "fail" ? "failed" : "could not be evaluated"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {(checks.failing.length > 0 || (checks.failing_omitted ?? 0) > 0) && (
            <p className="inspector-hint overview__foot">
              {(checks.failing_omitted ?? 0) > 0 && `${count(checks.failing_omitted ?? 0, "more check", "more checks")} failed. `}
              Error messages are left out, because they can quote values. Run {tool.toLowerCase() === "opentofu" ? "tofu" : "terraform"} plan to read them.
            </p>
          )}
        </section>
      )}
    </>
  );
}
