# Reading a report

A report is one HTML file. Open it in a browser; it needs no server and makes no network requests.

## What you see first

- **Plan reports** open on the resources that change, at a size you can read. If the whole diagram fits at that size, you see all of it.
- **State reports** open on the top of the diagram.
- **Fit** in the toolbar (or the `0` key) shows the whole diagram. Clicking a card that is too small to read zooms in around it.

With nothing selected, the panel on the right is an overview of the plan:

- **Things to know.** Anything tfviz could not show in full, such as a plan section it does not read.
- **Changed outside Terraform.** How many resources drifted since the last apply. Drifted resources that are part of the plan are marked "Drift" in the list, and the "Show" filter can list only those.
- **Outputs.** Which outputs are added, changed or removed, and whether each is sensitive. Values are never read.
- **Checks.** How many checks passed and failed, and which failed. Error messages are left out, because they can quote values.

## Helper resources

Resources from helper providers, such as `random_password`, `null_resource` and `terraform_data`, sit in a "Supporting resources" group. They show their address and change only. See [support.md](support.md#helper-providers).

## Keyboard

| Key | Action |
| --- | --- |
| Tab | Move between cards and controls |
| Enter or Space | Select the focused card |
| Escape | Clear the selection |
| Arrow keys | Move the diagram, when it has focus |
| `+` and `-` | Zoom in and out |
| `0` | Fit the whole diagram |
| Up and Down in the list | Move through resources |

The keyboard button in the toolbar shows the same list. Every resource is also in the list on the left, so the diagram is never the only way to review a change.

## Linking to a resource

Select a resource and choose "Copy link to this resource". The link is the file's own address with a short fragment, for example `#r=r12&view=after`. It works for anyone who opens the same file from the same place, such as a CI artefact page.

The fragment holds the resource's ID within the report, the structure and the view. It holds no names or addresses. The local explorer (`tfviz explore`) does not offer links, because its address is a private session on your machine.
