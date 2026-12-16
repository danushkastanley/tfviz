import { useState } from "react";
import type { Resource } from "../report/schema.gen";
import { toolName, type ReportIndex } from "../report/view";
import { ResourceIcon } from "../icons/ResourceIcon";
import { ChangeBadge } from "../graph/ChangeBadge";
import { ChangeNotes } from "./ChangeNotes";
import { MetadataTable } from "./MetadataTable";
import { Overview } from "./Overview";
import { RelationshipList } from "./RelationshipList";

interface Props {
  index: ReportIndex;
  resource: Resource | undefined;
  /** Whether the page address is worth copying as a link to the resource. */
  linkable: boolean;
  onSelect: (id: string) => void;
}

export function Inspector({ index, resource, linkable, onSelect }: Props) {
  if (!resource) return <Overview report={index.report} />;
  return (
    <aside className="inspector" aria-label={`Inspector: ${resource.label}`}>
      <header className="inspector-header">
        <span className="inspector-header__icon">
          <ResourceIcon resource={resource} size={20} />
        </span>
        <div>
          <h2>{resource.label}</h2>
          <p className="inspector-header__type">
            {resource.type}
            {resource.mode === "data" && " · data source"}
          </p>
        </div>
      </header>

      <div className="inspector-change">
        <ChangeBadge action={resource.change.action} />
        <ChangeNotes resource={resource} tool={toolName(index.report)} />
      </div>

      <section aria-labelledby="inspector-identity">
        <h3 id="inspector-identity">Identity</h3>
        <dl className="field-list">
          <CopyRow label="Address" value={resource.address} />
          <CopyRow label="Module" value={resource.module || "Root module"} />
          <CopyRow label="Provider" value={resource.provider} />
        </dl>
        {linkable && <CopyLink />}
      </section>

      {resource.support !== "utility" && <MetadataTable fields={resource.metadata} />}

      <section aria-labelledby="inspector-relationships">
        <h3 id="inspector-relationships">Relationships</h3>
        <p className="inspector-hint">Recorded associations and the evidence for each. They do not show live traffic.</p>
        <RelationshipList index={index} resource={resource} onSelect={onSelect} />
      </section>
    </aside>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => setCopied(false),
    );
  };
  return (
    <div className="field-row">
      <dt>{label}</dt>
      <dd className="copy-row">
        <code>{value}</code>
        <button type="button" className="icon-button" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? "Copied" : "Copy"}
        </button>
      </dd>
    </div>
  );
}

/**
 * Copies the page address, which names this resource by its ID in the
 * report. The link works for anyone who has the same report file.
 */
function CopyLink() {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(window.location.href).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => setCopied(false),
    );
  };
  return (
    <button type="button" className="link-button inspector-link" onClick={copy}>
      {copied ? "Link copied" : "Copy link to this resource"}
    </button>
  );
}
