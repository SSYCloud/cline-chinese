import { getAxiosSettings } from "@shared/net"
import { type RouterProvider, routerAccounts } from "@shared/routerAccounts"
import axios from "axios"
import { Logger } from "@/shared/services/Logger"

// The two deployments publish independently. No account token is needed.
const FRONTIER_PAGE_TYPE = 4

export async function fetchFrontierModelIds(provider: RouterProvider): Promise<string[] | undefined> {
	try {
		const { data: body } = await axios.get(`${routerAccounts[provider].api}/page_config/get`, {
			...getAxiosSettings(),
			params: { page_type: FRONTIER_PAGE_TYPE },
			timeout: 5000,
			maxContentLength: 128 * 1024,
		})
		const page = body?.data
		const entries = page?.config?.frontier_models
		if (body?.code !== 0 || page?.status !== 1 || page.page_type !== FRONTIER_PAGE_TYPE || !Array.isArray(entries)) {
			return undefined
		}
		const ids = new Set<string>()
		for (const entry of entries) {
			const id = typeof entry?.id === "string" ? entry.id.trim() : ""
			if (id) ids.add(id)
		}
		// A published empty array deliberately removes the cards. Invalid data falls back.
		return entries.length && !ids.size ? undefined : [...ids]
	} catch {
		Logger.warn(`Could not load ${provider} frontier models`)
		return undefined
	}
}
