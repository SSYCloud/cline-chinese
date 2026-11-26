import { JevClient, type JevClientOptions } from "./client"
import { compact } from "./compact"
import type { CompactOptions, CompactResult, Message } from "./types"

export type CompactMessagesOptions = CompactOptions & JevClientOptions

/** `compact` with a `JevClient` built from the options (key from `TYPESAFE_API_KEY` by default). */
export function compactMessages(messages: readonly Message[], options: CompactMessagesOptions = {}): Promise<CompactResult> {
	return compact(messages, new JevClient(options), options)
}
