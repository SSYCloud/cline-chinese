import { type ResolvedTypesafeConfig, TYPESAFE_BASE_URL } from "./config"
import { type JevAsker, JevClient } from "./library"

export function createJevAsker(config: ResolvedTypesafeConfig): JevAsker {
	if (!config.apiKey) {
		throw new Error("未配置决策模型 API Key")
	}
	return new JevClient({
		apiKey: config.apiKey,
		model: config.model,
		baseUrl: config.baseUrl ?? TYPESAFE_BASE_URL,
	})
}
