import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const READ_ONLY_PROXMOX = new Set([
	"generate_terraform", "get_cluster_status", "get_firewall_rules", "get_guest_ips", "get_ha_resources",
	"get_next_vmid", "get_node_status", "get_nodes", "get_pools", "get_rrd_data", "get_storage",
	"get_task_status", "get_vm_config", "get_vm_status", "get_vms", "list_backups", "list_snapshots_lxc",
	"list_snapshots_vm", "list_templates", "whoami",
]);
function isMutatingWorkProxmox(toolName: string): boolean {
	if (!toolName.startsWith("mcp__work_proxmox__")) return false;
	const operation = toolName.slice("mcp__work_proxmox__".length).replace(/^proxmox_/, "");
	return !READ_ONLY_PROXMOX.has(operation);
}

export default function planMode(pi: ExtensionAPI) {
	let enabled = false;
	let toolsBeforePlan: string[] | undefined;
	const reportPlan = () => pi.events?.emit("pi-cockpit:plan-state:v1", { version: 1, enabled });
	const stopPlanQuery = pi.events?.on("pi-cockpit:plan-state-query:v1", reportPlan);
	pi.on("session_shutdown", () => { stopPlanQuery?.(); });

	function setPlanTools(): void {
		if (toolsBeforePlan === undefined) toolsBeforePlan = pi.getActiveTools();
		const required = new Set(["ask_user", "subagent", "todo"]);
		pi.setActiveTools([...new Set([
			...toolsBeforePlan.filter((name) => name !== "bash" && name !== "edit" && name !== "write" && name !== "openrig_delegate" && name !== "openrig_resolve_human_request" && name !== "openrig_answer_human_request" && !isMutatingWorkProxmox(name)),
			...pi.getAllTools().filter((tool) => required.has(tool.name) || tool.annotations?.readOnlyHint === true).map((tool) => tool.name),
		])]);
	}

	function toggle(ctx: ExtensionContext) {
		enabled = !enabled;
		reportPlan();
		if (enabled) {
			setPlanTools();
			ctx.ui.notify("Plan mode enabled: writes, OpenRig dispatch, and Proxmox mutations are blocked.");
		} else {
			pi.setActiveTools(toolsBeforePlan ?? pi.getActiveTools());
			toolsBeforePlan = undefined;
			ctx.ui.notify("Plan mode disabled.");
		}
	}

	pi.registerFlag("plan", { description: "Start in read-only plan mode", type: "boolean", default: false });
	pi.registerCommand("plan", { description: "Toggle read-only plan mode", handler: async (_args, ctx) => toggle(ctx) });
	pi.on("session_start", async () => { if (pi.getFlag("plan") === true) { enabled = true; setPlanTools(); } reportPlan(); });
	pi.on("tool_call", async (event) => {
		if (!enabled) return;
		if (event.toolName === "bash" || event.toolName === "edit" || event.toolName === "write" || event.toolName === "openrig_delegate" || event.toolName === "openrig_resolve_human_request" || event.toolName === "openrig_answer_human_request") {
			return { block: true, reason: "Plan mode blocks mutating tools. Disable it with /plan first." };
		}
		if (isMutatingWorkProxmox(event.toolName)) return { block: true, reason: "Plan mode blocks mutating work Proxmox operations." };
	});
}
