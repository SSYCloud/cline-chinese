import { afterEach, describe, expect, it, spyOn } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import axios from "axios"
import type { Controller } from ".."
import { refreshShengSuanYunModels } from "./refreshShengSuanYunModels"

describe("Router model catalogs", () => {
	let root: string
	afterEach(async () => {
		if (root) await rm(root, { recursive: true, force: true })
	})

	it("uses separate hosts and caches, validates featured IDs, and preserves published order", async () => {
		root = await mkdtemp(join(tmpdir(), "cline-catalog-"))
		const controller = { context: { globalStorageUri: { fsPath: root } } } as Controller
		let offline = false
		let status = 1
		let entries: unknown[] = [
			{ id: " b ", name: "Old display name" },
			{ id: "absent" },
			null,
			{ id: "a", label: "NEW" },
			{ id: "a" },
		]
		const get = spyOn(axios, "get").mockImplementation((async (url: string) => {
			if (offline) throw new Error("offline")
			if (url.includes("/page_config/")) {
				return { data: { code: 0, data: { page_type: 4, status, config: { frontier_models: entries } } } }
			}
			const ids = url.includes("cogfoundry") ? ["a", "b"] : ["a"]
			return {
				data: {
					data: ids.map((api_name) => ({
						api_name,
						name: "Model " + api_name,
						description: "Catalog description",
						support_apis: ["/v1/chat/completions"],
					})),
				},
			}
		}) as typeof axios.get)
		const load = (cogFoundry: boolean) => refreshShengSuanYunModels(controller, { cogFoundry, includeFrontier: true })
		try {
			const cog = await load(true)
			expect(cog.frontierModelIds).toEqual(["b", "a"])
			expect(cog.models.b.name).toBe("Model b")
			expect(cog.models.b.description).toBe("Catalog description")
			expect((await load(false)).frontierModelIds).toEqual(["a"])
			entries = [{ id: "a" }, { id: "b" }]
			expect((await load(true)).frontierModelIds).toEqual(["a", "b"])
			for (const domain of ["cogfoundry.ai", "shengsuanyun.com"]) {
				expect(get).toHaveBeenCalledWith(
					`https://api.${domain}/page_config/get`,
					expect.objectContaining({ params: { page_type: 4 } }),
				)
				expect(get).toHaveBeenCalledWith(`https://router.${domain}/api/v1/models`, expect.anything())
			}
			entries = []
			expect((await load(true)).hasFrontierConfig).toBe(true)
			entries = [null, { name: "no id" }]
			expect((await load(true)).hasFrontierConfig).toBe(false)
			entries = [{ id: "b" }]
			status = 0
			expect((await load(true)).hasFrontierConfig).toBe(false)
			offline = true
			expect(Object.keys((await load(true)).models)).toEqual(["a", "b"])
			expect(Object.keys((await load(false)).models)).toEqual(["a"])
			expect((await load(true)).hasFrontierConfig).toBe(false)
		} finally {
			get.mockRestore()
		}
	})
})
