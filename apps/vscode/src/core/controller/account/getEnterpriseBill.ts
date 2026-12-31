import type { EnterpriseBillRequest, EnterpriseBillResponse } from "@shared/proto/cline/account"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function getEnterpriseBill(controller: Controller, request: EnterpriseBillRequest): Promise<EnterpriseBillResponse> {
	return readRouterAccount(controller, {}, (service) => service.getEnterpriseBill(request))
}
