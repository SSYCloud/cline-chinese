import type { UserCreditsData } from "@shared/proto/cline/account"
import type { EmptyRequest } from "@shared/proto/cline/common"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function getShengSuanYunUserCredits(controller: Controller, _request: EmptyRequest): Promise<UserCreditsData> {
	return readRouterAccount(controller, {}, (service) => service.fetchUserDataRPC())
}
