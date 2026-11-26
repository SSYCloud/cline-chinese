import { beforeEach, describe, expect, it, vi } from "vitest"

const listFunctionCommands = vi.fn()
vi.mock("@cline/core", () => ({
	listClaudePluginFunctionCommands: (options: unknown) => listFunctionCommands(options),
}))
vi.mock("@/shared/services/Logger", () => ({
	Logger: { debug: vi.fn(), error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}))

import { SdkPluginCommandCoordinator } from "./sdk-plugin-command-coordinator"

function makeCoordinator(options: { testDeleteThreshold?: number; pruneMessages?: () => Promise<void> } = {}) {
	const infos: string[] = []
	const pruneMessages = vi.fn(options.pruneMessages ?? (async () => {}))
	const coordinator = new SdkPluginCommandCoordinator({
		stateManager: {
			getSecretKey: (key: string) => (key === "typesafeApiKey" ? "sk-test" : ""),
			getGlobalSettingsKey: (key: string) =>
				key === "typesafeTestDeleteThreshold" ? options.testDeleteThreshold : undefined,
		} as never,
		sessions: { getActiveSession: () => undefined } as never,
		messages: { appendAndEmit: (messages: Array<{ text: string }>) => infos.push(messages[0].text) } as never,
		getDisplayedTaskId: () => "task-1",
		getWorkspaceRoot: async () => "/work",
		postStateToWebview: async () => {},
		pruneMessages,
	})
	return { coordinator, infos, pruneMessages }
}

describe("SdkPluginCommandCoordinator", () => {
	beforeEach(() => {
		listFunctionCommands.mockReset()
	})

	it("runs an installed plugin command with its arguments, passes SystemOne settings to the plugin, and shows the reply", async () => {
		const handler = vi.fn().mockResolvedValue({ reply: "lint done" })
		listFunctionCommands.mockResolvedValue([{ name: "lint-plugin", handler }])
		const { coordinator, infos } = makeCoordinator()

		await coordinator.run("/lint-plugin all")

		expect(handler).toHaveBeenCalledWith("all")
		expect(listFunctionCommands).toHaveBeenCalledWith(
			expect.objectContaining({
				cwd: "/work",
				pluginOptions: {
					"fast-jev-compaction": expect.objectContaining({
						apiKey: "sk-test",
						baseUrl: "https://router.shengsuanyun.com/api/v1/decisions",
					}),
				},
			}),
		)
		expect(infos.at(-1)).toBe("lint done")
	})

	it("tells the user when no installed plugin provides the command", async () => {
		listFunctionCommands.mockResolvedValue([])
		const { coordinator, infos } = makeCoordinator()

		await coordinator.run("/lint-plugin")

		expect(infos).toEqual(["未找到插件命令 /lint-plugin。请确认插件已安装并重启会话。"])
	})

	it("reports a plugin handler failure in the chat instead of throwing", async () => {
		listFunctionCommands.mockResolvedValue([{ name: "lint-plugin", handler: vi.fn().mockRejectedValue(new Error("boom")) }])
		const { coordinator, infos } = makeCoordinator()

		await coordinator.run("/lint-plugin")

		expect(infos.at(-1)).toBe("/lint-plugin 失败：boom")
	})

	it("runs /prune-tests natively without consulting installed plugins", async () => {
		const { coordinator, infos } = makeCoordinator({ testDeleteThreshold: 0 })

		await coordinator.run("/prune-tests")

		expect(listFunctionCommands).not.toHaveBeenCalled()
		expect(infos.at(-1)).toBe("测试剪裁已关闭（testDeleteThreshold 为 0）")
	})

	it("rejects /prune-comments with an unknown scope and names the valid ones", async () => {
		const { coordinator, infos } = makeCoordinator()

		await coordinator.run("/prune-comments everything")

		expect(infos.at(-1)).toBe("用法：/prune-comments [diff|all]")
	})

	it("hands /prune-messages to the compaction path and posts no reply of its own", async () => {
		const { coordinator, infos, pruneMessages } = makeCoordinator()

		await coordinator.run("/prune-messages")

		expect(pruneMessages).toHaveBeenCalledTimes(1)
		expect(infos).toEqual(["正在执行 /prune-messages…"])
	})

	it("reports a failed /prune-messages through the chat without a second reply", async () => {
		const { coordinator, infos, pruneMessages } = makeCoordinator({
			pruneMessages: async () => {
				throw new Error("network down")
			},
		})

		await coordinator.run("/prune-messages")

		expect(pruneMessages).toHaveBeenCalledTimes(1)
		expect(infos.at(-1)).toBe("/prune-messages 失败：network down")
	})
})
