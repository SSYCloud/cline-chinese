import type { ApiProvider } from "@shared/api"
import { describe, expect, it } from "vitest"
import { convertApiConfigurationToProto, convertProtoToApiConfiguration } from "./api-configuration-conversion"

describe("api configuration provider conversion", () => {
	it("keeps each router's model details and API key separate across plan and act", () => {
		const result = convertProtoToApiConfiguration(
			convertApiConfigurationToProto({
				planModeApiProvider: "shengsuanyun",
				planModeShengSuanYunModelId: "example/a",
				planModeShengSuanYunModelInfo: { name: "Model A", supportsPromptCache: true },
				actModeApiProvider: "cogfoundry",
				actModeCogFoundryModelId: "example/b",
				actModeCogFoundryModelInfo: { name: "Model B", description: "Catalog description", supportsPromptCache: false },
				shengSuanYunApiKey: "ssy-key",
				cogFoundryApiKey: "cog-key",
			}),
		)
		expect(result.planModeShengSuanYunModelInfo?.name).toBe("Model A")
		expect(result.actModeApiProvider).toBe("cogfoundry")
		expect(result.actModeCogFoundryModelId).toBe("example/b")
		expect(result.actModeCogFoundryModelInfo?.name).toBe("Model B")
		expect(result.actModeCogFoundryModelInfo?.description).toBe("Catalog description")
		expect(result.planModeCogFoundryModelId).toBeUndefined()
		expect(result.shengSuanYunApiKey).toBe("ssy-key")
		expect(result.cogFoundryApiKey).toBe("cog-key")
	})

	it("round-trips SDK provider ids added after the legacy enum list", () => {
		const providers: ApiProvider[] = ["poolside", "v0", "xiaomi", "tencent-tokenhub", "chutes", "aiand", "zai-coding-plan"]

		for (const provider of providers) {
			const proto = convertApiConfigurationToProto({
				actModeApiProvider: provider,
				planModeApiProvider: provider,
			})

			// Assert field-by-field instead of toMatchObject: this file is also picked up by
			// the mocha integration runner (.vscode-test.mjs globs src/shared/**/*.test.js),
			// where vitest's jest-compat matchers like toMatchObject are not available.
			const result = convertProtoToApiConfiguration(proto)
			expect(result.actModeApiProvider).toBe(provider)
			expect(result.planModeApiProvider).toBe(provider)
		}
	})
})
