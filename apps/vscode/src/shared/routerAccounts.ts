export const routerAccounts = {
	shengsuanyun: {
		name: "胜算云",
		api: "https://api.shengsuanyun.com",
		router: "https://router.shengsuanyun.com/api/v1",
		keysUrl: "https://console.shengsuanyun.com/user/keys/?from=cline-chinese",
		modelsUrl: "https://router.shengsuanyun.com/model",
		apiKey: "shengSuanYunApiKey",
		personalKey: "shengSuanYunPersonalApiKey",
		enterpriseKeyActive: "shengSuanYunEnterpriseKeyActive",
		token: "shengSuanYunToken",
		user: "userInfo",
	},
	cogfoundry: {
		name: "CogFoundry",
		api: "https://api.cogfoundry.ai",
		router: "https://router.cogfoundry.ai/api/v1",
		keysUrl: "https://console.cogfoundry.ai/api-keys",
		modelsUrl: "https://cogfoundry.ai/en/models/",
		apiKey: "cogFoundryApiKey",
		personalKey: "cogFoundryPersonalApiKey",
		enterpriseKeyActive: "cogFoundryEnterpriseKeyActive",
		token: "cogFoundryToken",
		user: "cogFoundryUserInfo",
	},
} as const

export type RouterProvider = keyof typeof routerAccounts
