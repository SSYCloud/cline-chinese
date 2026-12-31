import type { EAccountList, RouterAccountRequest } from "@shared/proto/cline/account"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function getEnterpriseAccounts(controller: Controller, request: RouterAccountRequest): Promise<EAccountList> {
	return readRouterAccount(controller, request, (service) => service.getEnterpriseAccounts())
}
