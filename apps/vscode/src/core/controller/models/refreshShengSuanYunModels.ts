import { GlobalFileNames } from "@core/storage/disk"
import { getAxiosSettings } from "@shared/net"
import { type RouterModelsRequest, ShengSuanYunCompatibleModelInfo, ShengSuanYunModelInfo } from "@shared/proto/cline/models"
import { routerAccounts } from "@shared/routerAccounts"
import { fileExistsAtPath } from "@utils/fs"
import axios from "axios"
import fs from "fs/promises"
import path from "path"
import { Logger } from "@/shared/services/Logger"
import { Controller } from ".."
import { fetchFrontierModelIds } from "./frontierModels"

export async function refreshShengSuanYunModels(
	controller: Controller,
	request: RouterModelsRequest,
): Promise<ShengSuanYunCompatibleModelInfo> {
	const provider = request.cogFoundry ? "cogfoundry" : "shengsuanyun"
	const file = request.cogFoundry ? GlobalFileNames.cogFoundryModels : GlobalFileNames.shengSuanYunModels
	const cachePath = path.join(controller.context.globalStorageUri.fsPath, "cache", file)
	const frontier = request.includeFrontier ? fetchFrontierModelIds(provider) : undefined
	let typedModels: Record<string, ShengSuanYunModelInfo> = {}
	try {
		const res = await axios.get(`${routerAccounts[provider].router}/models`, { ...getAxiosSettings(), timeout: 30000 })
		const rawModels = res.data?.data
		if (!Array.isArray(rawModels)) {
			throw new Error("Invalid response format from ShengSuanYun API")
		}
		const parsePrice = (price: unknown) => Number(price) || 0
		for (const model of rawModels) {
			if (typeof model?.api_name !== "string" || !model.api_name || !Array.isArray(model.support_apis)) {
				continue
			}
			const inputArch = model.architecture?.input
			const supportsImages = typeof inputArch === "string" ? inputArch.toLowerCase().includes("image") : false
			typedModels[model.api_name] = {
				name: typeof model.name === "string" ? model.name.trim() : undefined,
				maxTokens: model.max_tokens ?? 0,
				contextWindow: model.context_window ?? 0,
				supportsImages,
				supportsPromptCache: Boolean(model.supports_prompt_cache),
				inputPrice: parsePrice(model.pricing?.input_price),
				outputPrice: parsePrice(model.pricing?.output_price),
				cacheReadsPrice: parsePrice(model.pricing?.cached_price),
				cacheWritesPrice: parsePrice(model.pricing?.cache_write_price),
				description: typeof model.description === "string" ? model.description.trim() : "",
				endPoints: model.support_apis || [],
			}
		}
		await fs.mkdir(path.dirname(cachePath), { recursive: true })
		await fs.writeFile(cachePath, JSON.stringify(typedModels))
	} catch {
		Logger.warn(`Failed to refresh ${provider} models or save the catalog`)
		if (!Object.keys(typedModels).length && (await fileExistsAtPath(cachePath))) {
			try {
				const cached = JSON.parse(await fs.readFile(cachePath, "utf8"))
				if (cached && typeof cached === "object" && !Array.isArray(cached)) typedModels = cached
			} catch {
				Logger.warn(`Failed to read cached ${provider} models`)
			}
		}
	}
	const frontierModelIds = await frontier
	return ShengSuanYunCompatibleModelInfo.create({
		models: typedModels,
		frontierModelIds: frontierModelIds?.filter((id) => Object.hasOwn(typedModels, id)),
		hasFrontierConfig: frontierModelIds !== undefined,
	})
}
