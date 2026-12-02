import assert from "node:assert/strict";
import test from "node:test";
import planMode from "./plan-mode.ts";

test("plan mode removes shell and mutation tools", async () => {
	let active = ["read", "bash", "edit", "write", "openrig_delegate", "openrig_resolve_human_request", "openrig_answer_human_request", "openrig_human_requests", "openrig_status", "ask_user", "todo"];
	const handlers = new Map<string, Function>();
	const commands = new Map<string, Function>();
	const pi = {
		getActiveTools: () => active,
		setActiveTools: (tools: string[]) => { active = tools; },
		getAllTools: () => [],
		getFlag: () => false,
		registerFlag: () => {},
		registerCommand: (name: string, value: { handler: Function }) => commands.set(name, value.handler),
		on: (name: string, handler: Function) => handlers.set(name, handler),
	};
	planMode(pi as never);
	await commands.get("plan")!("", { ui: { notify: () => {} } });
	for (const name of ["bash", "edit", "write", "openrig_delegate", "openrig_resolve_human_request", "openrig_answer_human_request"]) {
		assert.equal(active.includes(name), false);
		assert.equal((await handlers.get("tool_call")!({ toolName: name, input: {} }))?.block, true);
	}
	for (const name of ["openrig_human_requests", "openrig_status"]) {
		assert.equal(active.includes(name), true);
		assert.equal(await handlers.get("tool_call")!({ toolName: name, input: {} }), undefined);
	}
	await commands.get("plan")!("", { ui: { notify: () => {} } });
	assert.equal(active.includes("openrig_resolve_human_request"), true);
	assert.equal(active.includes("openrig_answer_human_request"), true);
});
