import type { RouterAccountRequest } from "@shared/proto/cline/account"
import { routerAccounts } from "@shared/routerAccounts"
import { type ShengSuanYunAccountService, ShengSuanYunAuthError } from "@/sdk/shengsuanyun-account-service"
import type { Controller } from "../index"

// An expired request must never clear the account that signed in after it started.
export async function readRouterAccount<T>(
	controller: Controller,
	request: RouterAccountRequest,
	read: (service: ShengSuanYunAccountService) => Promise<T>,
): Promise<T> {
	const service = controller.routerAccount(request.cogFoundry)
	const { token } = routerAccounts[service.provider]
	const session = controller.stateManager.getSecretKey(token)
	try {
		const result = await read(service)
		if (controller.stateManager.getSecretKey(token) !== session) {
			throw new Error("账户已切换，请重试")
		}
		return result
	} catch (error) {
		if (
			error instanceof ShengSuanYunAuthError &&
			error.scope === "session" &&
			controller.stateManager.getSecretKey(token) === session
		) {
			await controller.handleShengSuanYunSignOut(service.provider)
		}
		throw error
	}
}
