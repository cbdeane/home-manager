import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const WORK_PROXMOX_TOOL_PREFIX = "mcp__work_proxmox__";
const MAX_ARGUMENTS_LENGTH = 8_000;
const READ_ONLY_OPERATIONS = new Set([
	"generate_terraform",
	"get_cluster_status",
	"get_firewall_rules",
	"get_guest_ips",
	"get_ha_resources",
	"get_next_vmid",
	"get_node_status",
	"get_nodes",
	"get_pools",
	"get_rrd_data",
	"get_storage",
	"get_task_status",
	"get_vm_config",
	"get_vm_status",
	"get_vms",
	"list_backups",
	"list_snapshots_lxc",
	"list_snapshots_vm",
	"list_templates",
	"whoami",
]);

function formatArguments(arguments_: Record<string, unknown>): string | undefined {
	try {
		const formatted = JSON.stringify(arguments_, null, 2) ?? "{}";
		return formatted.length <= MAX_ARGUMENTS_LENGTH ? formatted : undefined;
	} catch {
		return undefined;
	}
}

export default function workProxmoxPermissionGate(pi: ExtensionAPI) {
	pi.on("tool_call", async (event, ctx) => {
		if (!event.toolName.startsWith(WORK_PROXMOX_TOOL_PREFIX)) return;

		const tool = pi.getAllTools().find((candidate) => candidate.name === event.toolName);
		const operation = event.toolName.slice(WORK_PROXMOX_TOOL_PREFIX.length).replace(/^proxmox_/, "");
		if (tool?.annotations?.readOnlyHint === true || READ_ONLY_OPERATIONS.has(operation)) return;
		const formattedArguments = formatArguments(event.input);
		if (formattedArguments === undefined) {
			return {
				block: true,
				reason: `Blocked ${event.toolName}: arguments exceed the confirmation display limit or cannot be formatted.`,
			};
		}

		if (!ctx.hasUI) {
			return {
				block: true,
				reason: `Blocked ${event.toolName}: human confirmation requires an interactive UI.`,
			};
		}

		const approved = await ctx.ui.confirm(
			"Allow work Proxmox tool call?",
			`${event.toolName}\n\nArguments:\n${formattedArguments}`,
		);
		if (!approved) {
			return { block: true, reason: `Blocked ${event.toolName}: not approved by the user.` };
		}
	});
}
