import type { RouterKeyRequest } from "@shared/proto/cline/account"
import { Empty } from "@shared/proto/cline/common"
import type { Controller } from "../index"

export async function switchShengSuanYunApiKey(controller: Controller, request: RouterKeyRequest): Promise<Empty> {
	await controller.switchShengSuanYunApiKey(request.value, request.cogFoundry ? "cogfoundry" : "shengsuanyun", request.personal)
	return Empty.create({})
}
