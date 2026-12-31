import { describe, expect, it, mock } from "bun:test"
import { ShengSuanYunAuthError } from "@/sdk/shengsuanyun-account-service"
import type { Controller } from ".."
import { readRouterAccount } from "./ssyAuthFailure"

describe("router account session isolation", () => {
	it("only clears the session whose token failed, even when both providers are signed in", async () => {
		const sessions = { shengSuanYunToken: "s", cogFoundryToken: "c" }
		const clear = mock(() => {})
		const controller = {
			routerAccount: (cog: boolean) => ({ provider: cog ? "cogfoundry" : "shengsuanyun" }),
			stateManager: { getSecretKey: (key: keyof typeof sessions) => sessions[key] },
			handleShengSuanYunSignOut: clear,
		} as unknown as Controller
		const expired = new ShengSuanYunAuthError("expired", 20002)
		const load = (read: () => Promise<string>) => readRouterAccount(controller, { cogFoundry: true }, read)
		await expect(
			load(async () => {
				sessions.cogFoundryToken = "new"
				throw expired
			}),
		).rejects.toThrow("expired")
		await expect(
			load(async () => {
				sessions.cogFoundryToken = "newer"
				return "stale"
			}),
		).rejects.toThrow("账户已切换")
		expect(clear).not.toHaveBeenCalled()
		await expect(
			load(async () => {
				throw expired
			}),
		).rejects.toThrow("expired")
		expect(clear).toHaveBeenCalledTimes(1)
		expect(clear).toHaveBeenCalledWith("cogfoundry")
	})
})
