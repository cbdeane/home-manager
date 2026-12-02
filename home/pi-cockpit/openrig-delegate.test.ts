import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { DESTINATIONS, MAX_MESSAGE_LENGTH, commandFor, validateDelegation } from "./openrig-delegate.ts";

test("only the fourteen canonical Luhono seats are allowed", () => {
	assert.equal(DESTINATIONS.size, 14);
	assert.doesNotThrow(() => validateDelegation("architecture-collaborator@luhono", "hello"));
	assert.throws(() => validateDelegation("architecture.collaborator", "hello"));
});

test("delegation command uses one quoted remote command and ends option parsing", () => {
	assert.deepEqual(commandFor("architecture-collaborator@luhono", "hello"), [
		"rig-control", "'rig' 'send' '--verify' '--json' '--' 'architecture-collaborator@luhono' 'hello'",
	]);
	assert.throws(() => commandFor("architecture-collaborator@luhono", "x".repeat(MAX_MESSAGE_LENGTH + 1)));
	assert.throws(() => commandFor("invalid@luhono", "hello"));
	assert.throws(() => commandFor("architecture-collaborator@luhono", " \n\t"));
	assert.throws(() => commandFor("architecture-collaborator@luhono", "hello\0world"));
});

test("remote shell preserves exact message bytes without executing message syntax", () => {
	const destination = "architecture-collaborator@luhono";
	const messages = [
		"hello world\n\nsecond paragraph; with (parentheses)",
		"Charles's \"quoted\" text and backslash \\",
		"$(printf injected >&2) `printf injected >&2`; printf injected >&2 #",
		"'; printf injected >&2; #",
		"--dangerously-interact --reason not-authorized",
		"emoji 🦀; café; 日本語\r\n\tend\n",
		"x".repeat(MAX_MESSAGE_LENGTH),
	];
	for (const message of messages) {
		const [host, command] = commandFor(destination, message);
		assert.equal(host, "rig-control");
		// A shell function captures argv; no SSH, real rig command or dispatch.
		const script = 'rig() { printf "%s\\000" "$@"; }; ' + command;
		const result = spawnSync(process.env.TEST_SHELL ?? "/bin/sh", ["-c", script], { encoding: "utf8" });
		assert.equal(result.status, 0, result.stderr);
		assert.equal(result.stderr, "");
		assert.deepEqual(result.stdout.split("\0"), [
			"send", "--verify", "--json", "--", destination, message, "",
		]);
	}
});

test("confirmation remains mandatory and displays the exact proposed message", async () => {
	const { default: register } = await import("./openrig-delegate.ts");
	let tool: any;
	register({ registerTool(value: any) { tool = value; } } as any);
	const input = { destination: "architecture-collaborator@luhono", message: "approved text" };
	await assert.rejects(() => tool.execute("test", input, undefined, undefined, { hasUI: false }), /interactive UI/);
	let prompted = false;
	await assert.rejects(() => tool.execute("test", input, undefined, undefined, {
		hasUI: true,
		ui: { async confirm(title: string, body: string) {
			prompted = true;
			assert.equal(title, "Send OpenRig message?");
			assert.equal(body, `Destination: ${input.destination}\n\nMessage:\n${input.message}`);
			return false;
		} },
	}), /not approved/);
	assert.equal(prompted, true);
});
