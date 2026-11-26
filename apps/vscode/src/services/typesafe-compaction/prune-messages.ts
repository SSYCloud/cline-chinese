import type { ContentBlock, MessageWithMetadata, ToolResultContent } from "@cline/shared"
import {
	type CallAction,
	type CompactOptions,
	type CompactResult,
	collectToolCalls,
	compact,
	type JevAsker,
	type Message,
	resolveOptions,
	truncatedResultText,
} from "./library"

export interface PruneToolCallsResult {
	messages: MessageWithMetadata[]
	changed: boolean
	result: CompactResult
}

function textOf(message: MessageWithMetadata): string {
	if (typeof message.content === "string") return message.content
	return message.content
		.filter((block) => block.type === "text")
		.map((block) => block.text)
		.join("\n")
}

function resultText(content: ToolResultContent["content"]): string {
	if (typeof content === "string") return content
	return content
		.filter((block) => block.type === "text")
		.map((block) => block.text)
		.join("\n")
}

/** Maps an SDK transcript onto the library's message shape; each block keeps its SDK id. */
export function toLibraryMessages(messages: readonly MessageWithMetadata[]): Message[] {
	return messages.map((message) => {
		const blocks = Array.isArray(message.content) ? message.content : []
		const toolUses: Message["toolUses"] = []
		const toolResults: NonNullable<Message["toolResults"]> = []
		for (const block of blocks) {
			if (block.type === "tool_use") {
				toolUses.push({ tool_use_id: block.id, tool: block.name, input: block.input })
			} else if (block.type === "tool_result") {
				toolResults.push({
					tool_use_id: block.tool_use_id,
					text: resultText(block.content),
					isError: block.is_error ?? false,
				})
			}
		}
		const converted: Message = { role: message.role, text: textOf(message), toolUses }
		if (toolResults.length > 0) converted.toolResults = toolResults
		return converted
	})
}

function actionsByToolUseId(
	result: CompactResult,
	libraryMessages: readonly Message[],
	preserveRecentMessages: number,
): Map<string, CallAction> {
	const toolUseIdByCallId = new Map(
		collectToolCalls(libraryMessages, preserveRecentMessages).map((call) => [call.id, call.tool_use_id]),
	)
	const actions = new Map<string, CallAction>()
	for (const decision of result.decisions) {
		const toolUseId = toolUseIdByCallId.get(decision.id)
		if (toolUseId && decision.action !== "keep") actions.set(toolUseId, decision.action)
	}
	return actions
}

function truncateResultBlock(block: ToolResultContent, headChars: number): ToolResultContent {
	const text = truncatedResultText(resultText(block.content), block.is_error ?? false, headChars)
	return text === resultText(block.content) ? block : { ...block, content: text }
}

function applyToBlocks(
	blocks: ContentBlock[],
	actions: ReadonlyMap<string, CallAction>,
	headChars: number,
): { blocks: ContentBlock[]; changed: boolean } {
	let changed = false
	const next: ContentBlock[] = []
	for (const block of blocks) {
		if (block.type === "tool_use") {
			if (actions.get(block.id) === "drop_call") {
				changed = true
				continue
			}
		} else if (block.type === "tool_result") {
			const action = actions.get(block.tool_use_id)
			if (action === "drop_call") {
				changed = true
				continue
			}
			if (action === "drop_result") {
				const truncated = truncateResultBlock(block, headChars)
				if (truncated !== block) {
					changed = true
					next.push(truncated)
					continue
				}
			}
		}
		next.push(block)
	}
	return { blocks: next, changed }
}

function isBlank(blocks: ContentBlock[]): boolean {
	return blocks.every((block) => block.type === "text" && block.text.trim().length === 0)
}

/**
 * Drops the tool calls and results that Jev judges no longer needed. A dropped
 * call takes its result with it; a dropped result keeps a bounded head and a
 * note. Text is never edited, and a message left with no content is removed.
 * Asks Jev once per batch; throws when Jev fails, so the caller keeps the history.
 */
export async function pruneToolCalls(
	messages: readonly MessageWithMetadata[],
	asker: JevAsker,
	options: CompactOptions = {},
): Promise<PruneToolCallsResult> {
	const resolved = resolveOptions(options)
	const libraryMessages = toLibraryMessages(messages)
	const result = await compact(libraryMessages, asker, options)
	const actions = actionsByToolUseId(result, libraryMessages, resolved.preserveRecentMessages)

	const kept: MessageWithMetadata[] = []
	let changed = false
	for (const message of messages) {
		if (!Array.isArray(message.content)) {
			kept.push(message)
			continue
		}
		const applied = applyToBlocks(message.content, actions, resolved.truncateHeadChars)
		if (!applied.changed) {
			kept.push(message)
			continue
		}
		changed = true
		if (isBlank(applied.blocks)) continue
		kept.push({ ...message, content: applied.blocks })
	}
	return { messages: kept, changed, result }
}
