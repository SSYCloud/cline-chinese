import { createHash, randomBytes } from "node:crypto"

// The console only accepts a loopback /callback URL and S256 PKCE.
export class CogFoundryLogin {
	private pending?: { callbackUrl: string; state: string; verifier: string; expires: number }

	start(callbackUrl: string): string {
		const state = randomBytes(32).toString("base64url")
		const verifier = randomBytes(32).toString("base64url")
		this.pending = { callbackUrl, state, verifier, expires: Date.now() + 10 * 60_000 }
		const url = new URL("https://console.cogfoundry.ai/auth")
		url.search = new URLSearchParams({
			app_name: "Cline Chinese",
			callback_url: callbackUrl,
			state,
			code_challenge: createHash("sha256").update(verifier).digest("base64url"),
			code_challenge_method: "S256",
		}).toString()
		return url.toString()
	}

	consume(url: URL) {
		const pending = this.pending
		const params = url.searchParams
		if (
			!pending ||
			Date.now() >= pending.expires ||
			url.origin + url.pathname !== pending.callbackUrl ||
			params.getAll("state").length !== 1 ||
			params.get("state") !== pending.state
		) {
			throw new Error("CogFoundry 登录已过期或回调不匹配，请重新登录。")
		}
		this.pending = undefined
		const code = params.get("code")
		if (params.has("error") || params.getAll("code").length !== 1 || !code) {
			throw new Error("CogFoundry 未完成授权。")
		}
		return { code, callback_url: pending.callbackUrl, code_verifier: pending.verifier }
	}
}
