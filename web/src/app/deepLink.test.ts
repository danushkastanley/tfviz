import { describe, expect, it } from "vitest";
import { indexReport } from "../report/view";
import { idOf, loadSample } from "../test/sample";
import { defaultLinkState, formatLink, parseLink } from "./deepLink";

const report = loadSample();
const index = indexReport(report);
const cluster = idOf(report, "module.streaming.aws_msk_cluster.events");

describe("deep links", () => {
  it("round-trips a selection, structure and view", () => {
    const state = { resource: cluster, structure: "modules", view: "after" } as const;
    const fragment = formatLink(state, index);
    expect(fragment).toBe(`r=${cluster}&by=modules&view=after`);
    expect(parseLink(`#${fragment}`, index)).toEqual(state);
  });

  it("leaves defaults out, so an untouched report has no fragment", () => {
    expect(formatLink(defaultLinkState(index), index)).toBe("");
    expect(parseLink("", index)).toEqual(defaultLinkState(index));
  });

  it("carries only opaque IDs, never an address or a name", () => {
    const fragment = formatLink({ resource: cluster, structure: "modules", view: "before" }, index);
    for (const resource of report.resources) {
      expect(fragment).not.toContain(resource.address);
      expect(fragment).not.toContain(resource.label);
    }
    expect(cluster).toMatch(/^r[0-9]+$/);
  });

  it.each([
    ["an unknown resource", "#r=r99999"],
    ["an address instead of an ID", "#r=aws_vpc.main"],
    ["markup", "#r=%3Cscript%3E&by=%3Cb%3E&view=javascript:1"],
    ["an unknown structure and view", "#by=graph&view=future"],
    ["a group ID", "#r=g1"],
  ])("ignores %s", (_, hash) => {
    expect(parseLink(hash, index)).toEqual(defaultLinkState(index));
  });

  it("ignores a plan view in a state report", () => {
    const state = indexReport({ ...report, mode: "state" });
    expect(parseLink("#view=before", state).view).toBe("after");
    expect(formatLink({ resource: undefined, structure: "architecture", view: "after" }, state)).toBe("");
  });
});
