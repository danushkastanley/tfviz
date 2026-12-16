import { describe, expect, it } from "vitest";
import type { Change } from "../report/schema.gen";
import { loadSample } from "../test/sample";
import { describeAnnotation, hasDrift } from "./changes";

const sample = loadSample().resources.find((r) => r.change.action === "update");
if (!sample) throw new Error("the sample plan has no update");
const change = (extra: Partial<Change> = {}): Change => ({ ...sample.change, ...extra });

describe("hasDrift", () => {
  it("is true only for the drift annotations", () => {
    expect(hasDrift(change())).toBe(false);
    expect(hasDrift(change({ annotations: ["moved", "imported"] }))).toBe(false);
    expect(hasDrift(change({ annotations: ["drift_changed"] }))).toBe(true);
    expect(hasDrift(change({ annotations: ["forgotten", "drift_deleted"] }))).toBe(true);
  });
});

describe("describeAnnotation", () => {
  it("names the tool that made the plan", () => {
    expect(describeAnnotation("drift_changed", change(), "OpenTofu")).toBe("Changed outside OpenTofu since the last apply.");
    expect(describeAnnotation("drift_deleted", change(), "Terraform")).toBe("Deleted outside Terraform since the last apply.");
    expect(describeAnnotation("imported", change(), "Terraform")).toContain("Terraform starts managing");
  });

  it("gives the old address of a moved resource when the plan has one", () => {
    expect(describeAnnotation("moved", change({ previous_address: "aws_vpc.old" }), "Terraform")).toContain("Moved from aws_vpc.old.");
    expect(describeAnnotation("moved", change(), "Terraform")).toContain("Moved from another address.");
  });

  it("says a forgotten resource is left in place", () => {
    expect(describeAnnotation("forgotten", change({ action: "replace" }), "Terraform")).toContain("left in place, not destroyed");
  });
});
