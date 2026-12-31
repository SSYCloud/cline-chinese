import type { RouterAccountRequest } from "@shared/proto/cline/account"
import { Empty } from "@shared/proto/cline/common"
import type { Controller } from "../index"

export async function shengSuanYunLogoutClicked(controller: Controller, request: RouterAccountRequest): Promise<Empty> {
	await controller.handleShengSuanYunSignOut(request.cogFoundry ? "cogfoundry" : "shengsuanyun")
	return Empty.create({})
}
