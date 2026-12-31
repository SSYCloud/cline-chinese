import type { EProjectList, RouterAccountRequest } from "@shared/proto/cline/account"
import type { Controller } from "../index"
import { readRouterAccount } from "./ssyAuthFailure"

export async function getPersonalProjects(controller: Controller, request: RouterAccountRequest): Promise<EProjectList> {
	return readRouterAccount(controller, request, (service) => service.getPersonalProjects())
}
