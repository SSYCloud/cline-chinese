import { type RouterAccountRequest, UserCreditsData } from "@shared/proto/cline/account"
import { routerAccounts } from "@shared/routerAccounts"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function shengSuanYunUserData(controller: Controller, request: RouterAccountRequest): Promise<UserCreditsData> {
	const userData = await readRouterAccount(controller, request, async (service) =>
		request.cogFoundry ? UserCreditsData.create({ user: await service.getUserInfo() }) : service.fetchUserDataRPC(),
	)
	const account = routerAccounts[request.cogFoundry ? "cogfoundry" : "shengsuanyun"]
	controller.stateManager.setGlobalState(account.user, userData.user)
	return userData
}
