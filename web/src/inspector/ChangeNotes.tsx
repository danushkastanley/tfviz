import type { Resource } from "../report/schema.gen";
import { describeAnnotation, describeReplaceOrder } from "../theme/changes";

/** What the plan says about a change beyond its action: order, cause and history. */
export function ChangeNotes({ resource, tool }: { resource: Resource; tool: string }) {
  const { change } = resource;
  const order = describeReplaceOrder(change.replace_order);
  return (
    <>
      {order && <p>{order}</p>}
      {change.annotations?.map((annotation) => (
        <p key={annotation} className={annotation.startsWith("drift_") ? "inspector-drift" : undefined}>
          {describeAnnotation(annotation, change, tool)}
        </p>
      ))}
      {change.replace_fields && change.replace_fields.length > 0 && (
        <p>
          Replacement forced by <code>{change.replace_fields.join(", ")}</code>.
        </p>
      )}
      {resource.support === "generic" && (
        <p className="inspector-note">This resource type is not supported yet, so tfviz shows limited detail and no placement.</p>
      )}
      {resource.support === "utility" && (
        <p className="inspector-note">
          A helper resource. It supports the stack and has no place in the cloud architecture. Its values are left out, because helpers often hold
          secrets.
        </p>
      )}
    </>
  );
}
