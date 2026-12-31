import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ShengSuanYunModelPicker from "./ShengSuanYunModelPicker"

const mocks = vi.hoisted(() => ({
	refresh: vi.fn(),
	save: vi.fn(),
	setSsyModels: vi.fn(),
}))

vi.mock("@/services/grpc-client", () => ({ ModelsServiceClient: { refreshShengSuanYunModels: mocks.refresh } }))
vi.mock("@/context/ExtensionStateContext", () => ({
	useExtensionState: () => ({ apiConfiguration: {}, shengSuanYunModels: {}, setShengSuanYunModels: mocks.setSsyModels }),
}))
vi.mock("@/hooks/useDynamicProviderSelection", () => ({
	useDynamicProviderSelection: () => ({ selectedModelId: "", selectedModelInfo: {} }),
}))
vi.mock("./utils/useApiConfigurationHandlers", () => ({
	useApiConfigurationHandlers: () => ({ handleModeFieldsChange: mocks.save }),
}))
vi.mock("./common/ModelInfoView", () => ({ ModelInfoView: () => null }))
vi.mock("@vscode/webview-ui-toolkit/react", () => ({
	VSCodeLink: ({ children }: any) => <span>{children}</span>,
	VSCodeTextField: ({ value }: any) => <input readOnly value={value} />,
}))

describe("前沿模型", () => {
	beforeEach(() => vi.clearAllMocks())

	it("shows CogFoundry cards from the config and persists the ID and model metadata to its own slots", async () => {
		const info = { name: "Model A", description: "Catalog description", contextWindow: 32768, supportsImages: true }
		mocks.refresh.mockResolvedValue({
			models: { "test/model": info },
			hasFrontierConfig: true,
			frontierModelIds: ["test/model"],
		})
		render(<ShengSuanYunModelPicker currentMode="act" provider="cogfoundry" />)
		fireEvent.click(await screen.findByText("Model A"))
		expect(screen.getByText("Catalog description")).toBeInTheDocument()
		expect(screen.queryByText("NEW")).toBeNull()
		expect(mocks.refresh).toHaveBeenCalledWith({ cogFoundry: true, includeFrontier: true })
		expect(mocks.save).toHaveBeenCalledWith(
			{
				id: { plan: "planModeCogFoundryModelId", act: "actModeCogFoundryModelId" },
				info: { plan: "planModeCogFoundryModelInfo", act: "actModeCogFoundryModelInfo" },
			},
			{ id: "test/model", info },
			"act",
		)
		expect(mocks.setSsyModels).not.toHaveBeenCalled()
		expect(screen.queryByText("体验模型")).toBeNull()
	})

	it("preserves Shengsuanyun trial and free tabs and respects an intentionally empty published list", async () => {
		mocks.refresh.mockResolvedValue({ models: {}, hasFrontierConfig: true, frontierModelIds: [] })
		render(<ShengSuanYunModelPicker currentMode="plan" provider="shengsuanyun" />)
		await waitFor(() => expect(mocks.setSsyModels).toHaveBeenCalled())
		expect(screen.getByText("体验模型")).toBeInTheDocument()
		expect(screen.getByText("免费模型")).toBeInTheDocument()
		fireEvent.click(screen.getByText("前沿模型"))
		expect(screen.getByText(/暂无前沿模型/)).toBeInTheDocument()
		expect(screen.queryByText("deepseek/deepseek-v4-pro")).toBeNull()
	})

	it("uses the bundled list only as fallback when config is unavailable", async () => {
		mocks.refresh.mockResolvedValue({ models: {}, hasFrontierConfig: false, frontierModelIds: [] })
		render(<ShengSuanYunModelPicker currentMode="plan" />)
		fireEvent.click(screen.getByText("前沿模型"))
		expect(await screen.findByText("deepseek/deepseek-v4-pro")).toBeInTheDocument()
	})

	it.each(["shengsuanyun", "cogfoundry"] as const)("limits fallback cards to available %s models", async (provider) => {
		mocks.refresh.mockResolvedValue({
			models: { "deepseek/deepseek-v4-pro": {} },
			hasFrontierConfig: false,
			frontierModelIds: [],
		})
		render(<ShengSuanYunModelPicker currentMode="act" provider={provider} />)
		fireEvent.click(screen.getByText("前沿模型"))
		expect(await screen.findByText("deepseek/deepseek-v4-pro")).toBeInTheDocument()
		expect(screen.queryByText("openai/gpt-6-astra")).toBeNull()
		expect(screen.queryByText("NEW")).toBeNull()
	})

	it("does not load account models for a caller-supplied catalog", () => {
		render(<ShengSuanYunModelPicker currentMode="plan" models={{}} />)
		expect(mocks.refresh).not.toHaveBeenCalled()
		expect(screen.queryByText("前沿模型")).toBeNull()
	})
})
