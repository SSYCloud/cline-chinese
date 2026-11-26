import type { ResolvedTypesafeConfig } from "./config"
import { changedLines, createTestFileAccess } from "./file-access"
import { type JevAsker, type PruneCommentsResult, type PruneTestsResult, pruneComments, pruneTests } from "./library"

export const PRUNE_TESTS_COMMAND = "prune-tests"
export const PRUNE_COMMENTS_COMMAND = "prune-comments"
export const PRUNE_MESSAGES_COMMAND = "prune-messages"

export const NATIVE_COMMANDS = [
	{ name: PRUNE_TESTS_COMMAND, description: "删除 Jev 判定为不再有保留价值的单元测试", argumentHint: undefined },
	{ name: PRUNE_COMMENTS_COMMAND, description: "删除低价值注释；范围为 diff（默认）或 all", argumentHint: "[diff|all]" },
	{ name: PRUNE_MESSAGES_COMMAND, description: "用 Jev 剪裁上下文中不再需要的工具调用与结果", argumentHint: undefined },
] as const

export type NativeCommandName = (typeof NATIVE_COMMANDS)[number]["name"]

export function isNativeCommandName(name: string): name is NativeCommandName {
	return NATIVE_COMMANDS.some((command) => command.name === name)
}

export type CommentScope = "diff" | "all"

export function parseCommentScope(args: string): CommentScope | undefined {
	const scope = args.trim().toLowerCase()
	if (scope === "" || scope === "diff") return "diff"
	if (scope === "all") return "all"
	return undefined
}

export function testPruneSummary(result: PruneTestsResult): string {
	const names = result.deleted.map((deletion) => `${deletion.file}:${deletion.name}(${deletion.keepTest.toFixed(2)})`)
	return `测试剪裁：${result.files} 个文件中删除 ${result.deleted.length}/${result.tests} 个测试，共 ${result.requests} 次请求${
		names.length > 0 ? `；${names.join(" ")}` : ""
	}`
}

export function commentPruneSummary(result: PruneCommentsResult, scope: CommentScope): string {
	const names = result.deleted.map((deletion) => `${deletion.file}:${deletion.startLine}(${deletion.keepComment.toFixed(2)})`)
	return `注释剪裁（${scope}）：${result.files} 个文件中删除 ${result.deleted.length}/${result.comments} 个注释块，共 ${result.requests} 次请求${
		names.length > 0 ? `；${names.join(" ")}` : ""
	}`
}

export interface NativeCommandDeps {
	workspaceRoot: () => Promise<string>
	config: () => ResolvedTypesafeConfig
	asker: () => JevAsker
	/** Runs `/prune-messages` against the session, reporting its own outcome in the chat. */
	pruneMessages: () => Promise<void>
}

function errorText(error: unknown): string {
	return error instanceof Error ? error.message : String(error)
}

async function runTestPrune(deps: NativeCommandDeps): Promise<string> {
	const { testDeleteThreshold } = deps.config()
	if (testDeleteThreshold <= 0) return "测试剪裁已关闭（testDeleteThreshold 为 0）"
	try {
		const root = await deps.workspaceRoot()
		const result = await pruneTests(createTestFileAccess(root), deps.asker(), { deleteThreshold: testDeleteThreshold })
		return testPruneSummary(result)
	} catch (error) {
		return `测试剪裁失败（${errorText(error)}）`
	}
}

async function runCommentPrune(deps: NativeCommandDeps, args: string): Promise<string> {
	const scope = parseCommentScope(args)
	if (!scope) return "用法：/prune-comments [diff|all]"
	const { commentDeleteThreshold } = deps.config()
	if (commentDeleteThreshold <= 0) return "注释剪裁已关闭（commentDeleteThreshold 为 0）"
	try {
		const root = await deps.workspaceRoot()
		const addedLines = scope === "diff" ? await changedLines(root) : undefined
		const result = await pruneComments(createTestFileAccess(root), deps.asker(), {
			deleteThreshold: commentDeleteThreshold,
			...(addedLines ? { addedLines } : {}),
		})
		return commentPruneSummary(result, scope)
	} catch (error) {
		return `注释剪裁失败（${errorText(error)}）`
	}
}

/**
 * Runs a VS Code-native slash command. Resolves to the reply to show in the
 * chat, or `undefined` when the command reports its own outcome.
 */
export async function runNativeCommand(
	name: NativeCommandName,
	args: string,
	deps: NativeCommandDeps,
): Promise<string | undefined> {
	switch (name) {
		case PRUNE_TESTS_COMMAND:
			return runTestPrune(deps)
		case PRUNE_COMMENTS_COMMAND:
			return runCommentPrune(deps, args)
		case PRUNE_MESSAGES_COMMAND:
			await deps.pruneMessages()
			return undefined
	}
}
