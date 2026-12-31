import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vitest"
import { AuthHandler } from "@/hosts/external/AuthHandler"
import { CogFoundryLogin } from "./cogfoundry-login"

vi.mock("@/services/uri/SharedUriHandler", () => ({ SharedUriHandler: { handleUri: vi.fn() } }))
vi.mock("@/hosts/host-provider", () => ({ HostProvider: { env: { getIdeRedirectUri: async () => ({ value: "" }) } } }))

const callback = "http://127.0.0.1:48801/callback"
const redirect = (state: string) => new URL(`${callback}?code=example-code-from-console&state=${state}`)

describe("CogFoundry browser authorization", () => {
	it("only accepts the dedicated loopback callback and returns the browser success page", async () => {
		const login = new CogFoundryLogin()
		const redeem = vi.fn()
		const listener = AuthHandler.forCallback(async (url) => {
			redeem(login.consume(url))
			listener.stop()
		})
		try {
			const callbackUrl = await listener.getCallbackUrl("/callback")
			const url = new URL(login.start(callbackUrl))
			expect((await fetch(new URL("/task", callbackUrl))).status).toBe(404)
			expect(redeem).not.toHaveBeenCalled()
			const target = new URL(callbackUrl)
			target.searchParams.set("state", url.searchParams.get("state")!)
			target.searchParams.set("code", "test-authorization-code")
			const response = await fetch(target)
			expect(response.status).toBe(200)
			expect(await response.text()).toContain("Authentication Success")
			expect(redeem).toHaveBeenCalledWith(
				expect.objectContaining({ callback_url: callbackUrl, code: "test-authorization-code" }),
			)
		} finally {
			listener.dispose()
		}
	})

	it("binds the console request to this callback and sends the verifier only when redeeming the code", () => {
		const login = new CogFoundryLogin()
		const url = new URL(login.start(callback))
		expect(url.origin + url.pathname).toBe("https://console.cogfoundry.ai/auth")
		const params = url.searchParams
		expect(params.get("callback_url")).toBe(callback)
		expect(params.get("code_challenge_method")).toBe("S256")
		expect(params.has("code_verifier")).toBe(false)
		const target = redirect(params.get("state")!)
		const exchange = login.consume(target)
		expect(exchange.callback_url).toBe(callback)
		expect(exchange.code).toBe("example-code-from-console")
		expect(createHash("sha256").update(exchange.code_verifier).digest("base64url")).toBe(params.get("code_challenge")!)
		expect(() => login.consume(target)).toThrow()
	})

	it("rejects stale, foreign, duplicated and denied redirects", () => {
		const login = new CogFoundryLogin()
		const begin = () => redirect(new URL(login.start(callback)).searchParams.get("state")!)
		const stale = begin()
		const target = begin()
		expect(() => login.consume(stale)).toThrow()
		expect(() => login.consume(new URL(target.href.replace("48801", "48802")))).toThrow()
		expect(() => login.consume(new URL(target.href + "&state=other"))).toThrow()
		expect(() => login.consume(new URL(target.href + "&error=access_denied"))).toThrow()
		expect(() => login.consume(target)).toThrow()
	})
})
