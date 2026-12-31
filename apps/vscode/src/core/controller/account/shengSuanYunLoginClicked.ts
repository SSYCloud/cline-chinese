import { ShengSuanYunLoginRequest } from "@shared/proto/cline/account"
import { String } from "@shared/proto/cline/common"
import { HostProvider } from "@/hosts/host-provider"
import { openExternal } from "@/utils/env"
import { Controller } from ".."

export async function shengSuanYunLoginClicked(controller: Controller, request: ShengSuanYunLoginRequest): Promise<String> {
	let authUrlString: string
	if (request.cogFoundry) {
		authUrlString = await controller.startCogFoundryLogin()
	} else {
		const authUrl = new URL("https://www.shengsuanyun.com/auth")
		authUrl.searchParams.set("from", request.from || "cline-chinese")
		authUrl.searchParams.set("callback_url", decodeURIComponent(await HostProvider.get().getCallbackUrl("/ssy")))
		authUrlString = authUrl.toString()
	}
	await openExternal(authUrlString)
	return String.create({ value: authUrlString })
}
