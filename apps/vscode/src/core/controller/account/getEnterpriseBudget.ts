import type { EnterpriseBudget, EnterpriseBudgetRequest } from "@shared/proto/cline/account"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function getEnterpriseBudget(controller: Controller, request: EnterpriseBudgetRequest): Promise<EnterpriseBudget> {
	return readRouterAccount(controller, {}, (service) => service.getEnterpriseBudget(request))
}
