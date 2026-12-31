import { type ModelInfo, shengSuanYunDefaultModelId, shengSuanYunDefaultModelInfo } from "@shared/api"
import type { ShengSuanYunModelInfo } from "@shared/proto/cline/models"
import { type RouterProvider, routerAccounts } from "@shared/routerAccounts"
import { Mode } from "@shared/storage/types"
import { VSCodeLink, VSCodeTextField } from "@vscode/webview-ui-toolkit/react"
import React, { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import styled from "styled-components"
import { useDynamicProviderSelection } from "@/hooks/useDynamicProviderSelection"
import { ModelsServiceClient } from "@/services/grpc-client"
import { useExtensionState } from "../../context/ExtensionStateContext"
import { ModelInfoView } from "./common/ModelInfoView"
import FeaturedModelCard, { Lure } from "./FeaturedModelCard"
import { getModeSpecificFields } from "./utils/providerUtils"
import { useApiConfigurationHandlers } from "./utils/useApiConfigurationHandlers"

export interface ShengSuanYunModelPickerProps {
	provider?: RouterProvider
	isPopup?: boolean
	currentMode: Mode
	initialModelTab?: "recommended" | "free"
	models?: Record<string, ModelInfo>
	modelId?: string
	onModelChange?: (modelId: string) => void
	label?: string
	inputId?: string
	allowCustomModelId?: boolean
}
// Star icon for favorites
const StarIcon = ({ isFavorite, onClick }: { isFavorite: boolean; onClick: (e: React.MouseEvent) => void }) => {
	return (
		<div
			onClick={onClick}
			style={{
				cursor: "pointer",
				color: isFavorite ? "var(--vscode-terminal-ansiBlue)" : "var(--vscode-descriptionForeground)",
				marginLeft: "8px",
				fontSize: "16px",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				userSelect: "none",
				WebkitUserSelect: "none",
			}}>
			{isFavorite ? "★" : "☆"}
		</div>
	)
}

export const recommendedModels = [
	{
		id: "ali/qwen3.5-plus",
		name: "",
		description: "免费体验", // gitleaks:allow
		label: "NEW",
	},
	{
		id: "deepseek/deepseek-v4-flash",
		name: "",
		description: "免费体验",
		label: "NEW",
	},
	{
		id: "baidu/ernie-4.5-turbo-128k",
		name: "",
		description: "免费体验",
		label: "NEW",
	},
	{
		id: "minimax/minimax-m2.5",
		name: "",
		description: "免费体验",
		label: "NEW",
	},
	{
		id: "bigmodel/glm-4.6",
		name: "",
		description: "免费体验",
		label: "NEW",
	},
]

export const freeModels = [
	{
		id: "agnes/agnes-2.5-flash",
		name: "agnes/agnes-2.5-flash",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "agnes/agnes-2.0-flash",
		name: "agnes/agnes-2.0-flash",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "ali/qwen3.5-4b",
		name: "ali/qwen3.5-4b",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "intern/intern-s1",
		name: "intern/intern-s1",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "intern/intern-s1-pro",
		name: "intern/intern-s1-pro",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "intern/internvl3.5",
		name: "intern/internvl3.5",
		description: "免费体验",
		label: "免费",
	},
	{
		id: "intern/intern-s2-preview",
		name: "intern/intern-s2-preview",
		description: "免费体验",
		label: "免费",
	},
]

const fallbackFrontierIds = [
	"deepseek/deepseek-v4-pro",
	"deepseek/deepseek-v4-flash-vision-exp",
	"openai/gpt-6-astra",
	"ali/qwen3.8-max-0902",
	"google/gemini-3.8-flash",
	"anthropic/claude-fable-5.1",
]

const ShengSuanYunModelPicker: React.FC<ShengSuanYunModelPickerProps> = ({
	provider = "shengsuanyun",
	isPopup,
	currentMode,
	initialModelTab,
	models,
	modelId,
	onModelChange,
	label = "模型",
	inputId = "model-search",
	allowCustomModelId = false,
}) => {
	const { apiConfiguration, shengSuanYunModels, setShengSuanYunModels } = useExtensionState()
	const cogFoundry = provider === "cogfoundry"
	const [cogFoundryModels, setCogFoundryModels] = useState<Record<string, ShengSuanYunModelInfo>>({})
	const catalog = cogFoundry ? cogFoundryModels : shengSuanYunModels
	const [frontierIds, setFrontierIds] = useState<string[]>(cogFoundry ? [] : fallbackFrontierIds)
	const [loading, setLoading] = useState(!models)
	const { handleModeFieldsChange } = useApiConfigurationHandlers()
	const modeFields = getModeSpecificFields(apiConfiguration, currentMode)
	const fallbackModelId = models
		? modelId && (models[modelId] || allowCustomModelId)
			? modelId
			: Object.keys(models)[0]
		: cogFoundry
			? (modeFields.cogFoundryModelId ?? "")
			: modeFields.shengSuanYunModelId || shengSuanYunDefaultModelId
	const [searchTerm, setSearchTerm] = useState(fallbackModelId)
	const [isDropdownVisible, setIsDropdownVisible] = useState(false)
	const [selectedIndex, setSelectedIndex] = useState(-1)
	const dropdownRef = useRef<HTMLDivElement>(null)
	const itemRefs = useRef<(HTMLDivElement | null)[]>([])
	const dropdownListRef = useRef<HTMLDivElement>(null)
	const [activeTab, setActiveTab] = useState<"recommended" | "common" | "free">(
		cogFoundry ? "common" : (initialModelTab ?? "recommended"),
	)

	const { selectedModelId: providerModelId, selectedModelInfo: providerModelInfo } = useDynamicProviderSelection(
		provider,
		apiConfiguration,
		currentMode,
	)
	const selectedModelId = models ? fallbackModelId : providerModelId
	const selectedModelInfo = models ? models[selectedModelId] : providerModelInfo

	const handleModelChange = (newModelId: string) => {
		if (models) {
			onModelChange?.(newModelId)
			setSearchTerm(newModelId)
			return
		}
		handleModeFieldsChange(
			cogFoundry
				? {
						id: { plan: "planModeCogFoundryModelId", act: "actModeCogFoundryModelId" },
						info: { plan: "planModeCogFoundryModelInfo", act: "actModeCogFoundryModelInfo" },
					}
				: {
						id: { plan: "planModeShengSuanYunModelId", act: "actModeShengSuanYunModelId" },
						info: { plan: "planModeShengSuanYunModelInfo", act: "actModeShengSuanYunModelInfo" },
					},
			{ id: newModelId, info: catalog[newModelId] },
			currentMode,
		)
		setSearchTerm(newModelId)
	}

	const handleSearchInput = (value: string) => {
		setSearchTerm(value)
		setIsDropdownVisible(true)
		if (!models) {
			handleModelChange(value.toLowerCase())
		}
	}

	useEffect(() => {
		setSearchTerm(fallbackModelId)
	}, [fallbackModelId])

	useEffect(() => {
		if (models) return
		let cancelled = false
		ModelsServiceClient.refreshShengSuanYunModels({ cogFoundry, includeFrontier: true })
			.then((res) => {
				if (cancelled) return
				if (cogFoundry) {
					setCogFoundryModels(res.models)
				} else {
					setShengSuanYunModels({ [shengSuanYunDefaultModelId]: shengSuanYunDefaultModelInfo, ...res.models })
				}
				if (res.hasFrontierConfig) {
					setFrontierIds(res.frontierModelIds)
				} else if (Object.keys(res.models).length) {
					setFrontierIds(fallbackFrontierIds.filter((id) => Object.hasOwn(res.models, id)))
				}
			})
			.catch(() => console.error("Failed to refresh router models"))
			.finally(() => {
				if (!cancelled) setLoading(false)
			})
		return () => {
			cancelled = true
		}
	}, [models, cogFoundry, setShengSuanYunModels])

	const cards =
		activeTab === "common"
			? frontierIds.map((id) => ({ id, name: catalog[id]?.name, description: catalog[id]?.description, label: undefined }))
			: activeTab === "free"
				? freeModels
				: recommendedModels

	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
				setIsDropdownVisible(false)
			}
		}

		document.addEventListener("mousedown", handleClickOutside)
		return () => {
			document.removeEventListener("mousedown", handleClickOutside)
		}
	}, [])

	const modelIds = useMemo(() => {
		return Object.keys(models ?? catalog).sort((a, b) => a.localeCompare(b))
	}, [models, catalog])

	const modelSearchResults = useMemo(() => {
		const term = models && searchTerm === fallbackModelId ? "" : searchTerm
		if (!term) return modelIds.map((id) => ({ id, parts: [id] }))
		const lowerSearchTerm = term.toLowerCase()
		const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
		const pattern = new RegExp(`(${escaped})`, "gi")
		return modelIds.filter((id) => id.toLowerCase().includes(lowerSearchTerm)).map((id) => ({ id, parts: id.split(pattern) }))
	}, [models, fallbackModelId, modelIds, searchTerm])

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (!isDropdownVisible) {
			return
		}

		switch (event.key) {
			case "ArrowDown":
				event.preventDefault()
				setSelectedIndex((prev) => (prev < modelSearchResults.length - 1 ? prev + 1 : prev))
				break
			case "ArrowUp":
				event.preventDefault()
				setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev))
				break
			case "Enter":
				event.preventDefault()
				if (selectedIndex >= 0 && selectedIndex < modelSearchResults.length) {
					handleModelChange(modelSearchResults[selectedIndex].id)
					setIsDropdownVisible(false)
				} else if (allowCustomModelId && searchTerm.trim()) {
					handleModelChange(searchTerm.trim())
					setIsDropdownVisible(false)
				}
				break
			case "Escape":
				setIsDropdownVisible(false)
				setSelectedIndex(-1)
				break
		}
	}

	const hasInfo = useMemo(() => {
		if (models) {
			return !!models[selectedModelId]
		}
		try {
			return modelIds.some((id) => id.toLowerCase() === searchTerm.toLowerCase())
		} catch {
			return false
		}
	}, [models, selectedModelId, modelIds, searchTerm])

	useEffect(() => {
		setSelectedIndex(-1)
		if (dropdownListRef.current) {
			dropdownListRef.current.scrollTop = 0
		}
	}, [searchTerm])

	useEffect(() => {
		if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
			itemRefs.current[selectedIndex]?.scrollIntoView({
				block: "nearest",
				behavior: "smooth",
			})
		}
	}, [selectedIndex])

	return (
		<div style={{ width: "100%" }}>
			<style>
				{`
				.model-item-highlight {
					background-color: var(--vscode-editor-findMatchHighlightBackground);
					color: inherit;
				}
				`}
			</style>
			<div style={{ display: "flex", flexDirection: "column" }}>
				<label htmlFor={inputId}>
					<span style={{ fontWeight: 500 }}>{label}</span>
				</label>
				{!models && (
					<TabsContainer style={{ marginTop: 4 }}>
						{!cogFoundry && (
							<>
								<Tab $active={activeTab === "recommended"} onClick={() => setActiveTab("recommended")}>
									体验模型
								</Tab>
								<Tab $active={activeTab === "free"} onClick={() => setActiveTab("free")}>
									免费模型
								</Tab>
							</>
						)}
						<Tab $active={activeTab === "common"} onClick={() => setActiveTab("common")}>
							前沿模型
						</Tab>
					</TabsContainer>
				)}

				{/* Model Cards */}
				{!models && (
					<div style={{ marginBottom: "6px" }}>
						{activeTab === "recommended" && <Lure from="CH_MC7LPRV0" />}
						{activeTab === "common" && loading ? (
							<p>正在加载前沿模型...</p>
						) : cards.length === 0 ? (
							<p>暂无前沿模型，可在下方搜索其他模型。</p>
						) : (
							cards.map((model) => (
								<FeaturedModelCard
									description={model.description}
									displayName={model.name || model.id}
									isSelected={selectedModelId === model.id}
									key={model.id}
									label={model.label}
									onClick={() => {
										handleModelChange(model.id)
										setIsDropdownVisible(false)
									}}
								/>
							))
						)}
					</div>
				)}
				<DropdownWrapper ref={dropdownRef}>
					<VSCodeTextField
						id={inputId}
						onBlur={() => {
							if (models && !models[searchTerm]) {
								setSearchTerm(fallbackModelId)
							}
						}}
						onFocus={() => setIsDropdownVisible(true)}
						onInput={(e) => handleSearchInput((e.target as HTMLInputElement)?.value ?? "")}
						onKeyDown={handleKeyDown}
						placeholder="搜索模型..."
						style={{
							width: "100%",
							zIndex: REQUESTY_MODEL_PICKER_Z_INDEX,
							position: "relative",
						}}
						value={searchTerm}>
						{searchTerm && (
							<div
								aria-label="清除"
								className="input-icon-button codicon codicon-close"
								onClick={() => handleSearchInput("")}
								slot="end"
								style={{
									display: "flex",
									justifyContent: "center",
									alignItems: "center",
									height: "100%",
								}}
							/>
						)}
					</VSCodeTextField>
					{isDropdownVisible && (
						<DropdownList ref={dropdownListRef}>
							{modelSearchResults.map((item, index) => {
								return (
									<DropdownItem
										$isSelected={index === selectedIndex}
										key={item.id}
										onClick={() => {
											handleModelChange(item.id)
											setIsDropdownVisible(false)
										}}
										onMouseEnter={() => setSelectedIndex(index)}
										ref={(el) => (itemRefs.current[index] = el)}>
										<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
											<span>
												{item.parts.map((part, i) =>
													i % 2 ? (
														<span className="model-item-highlight" key={i}>
															{part}
														</span>
													) : (
														part
													),
												)}
											</span>
										</div>
									</DropdownItem>
								)
							})}
						</DropdownList>
					)}
				</DropdownWrapper>
			</div>

			{hasInfo ? (
				<ModelInfoView
					isPopup={isPopup}
					modelInfo={selectedModelInfo}
					provider={provider}
					selectedModelId={selectedModelId}
				/>
			) : allowCustomModelId ? null : (
				<p
					style={{
						fontSize: "12px",
						marginTop: 0,
						color: "var(--vscode-descriptionForeground)",
					}}>
					该扩展会自动获取{routerAccounts[provider].name}上可用的最新模型列表{" "}
					<VSCodeLink href={routerAccounts[provider].modelsUrl} style={{ display: "inline", fontSize: "inherit" }}>
						{routerAccounts[provider].name}
					</VSCodeLink>
					{!cogFoundry && (
						<>
							如果你不确定使用哪个模型, Cline Chinese 可以和{" "}
							<VSCodeLink
								onClick={() => handleModelChange("anthropic/claude-sonnet-5")}
								style={{ display: "inline", fontSize: "inherit" }}>
								anthropic/claude-sonnet-5
							</VSCodeLink>
							很好的工作
						</>
					)}
				</p>
			)}
		</div>
	)
}

export default ShengSuanYunModelPicker

// Dropdown

const DropdownWrapper = styled.div`
	position: relative;
	width: 100%;
`

export const REQUESTY_MODEL_PICKER_Z_INDEX = 1_000

const DropdownList = styled.div`
	position: absolute;
	top: calc(100% - 3px);
	left: 0;
	width: calc(100% - 2px);
	max-height: 200px;
	overflow-y: auto;
	background-color: var(--vscode-dropdown-background);
	border: 1px solid var(--vscode-list-activeSelectionBackground);
	z-index: ${REQUESTY_MODEL_PICKER_Z_INDEX - 1};
	border-bottom-left-radius: 3px;
	border-bottom-right-radius: 3px;
`

const DropdownItem = styled.div<{ $isSelected: boolean }>`
	padding: 5px 10px;
	cursor: pointer;
	word-break: break-all;
	white-space: normal;

	background-color: ${({ $isSelected }) => ($isSelected ? "var(--vscode-list-activeSelectionBackground)" : "inherit")};

	&:hover {
		background-color: var(--vscode-list-activeSelectionBackground);
	}
`

// Markdown

const _StyledMarkdown = styled.div`
	font-family:
		var(--vscode-font-family),
		system-ui,
		-apple-system,
		BlinkMacSystemFont,
		"Segoe UI",
		Roboto,
		Oxygen,
		Ubuntu,
		Cantarell,
		"Open Sans",
		"Helvetica Neue",
		sans-serif;
	font-size: 12px;
	color: var(--vscode-descriptionForeground);

	p,
	li,
	ol,
	ul {
		line-height: 1.25;
		margin: 0;
	}

	ol,
	ul {
		padding-left: 1.5em;
		margin-left: 0;
	}

	p {
		white-space: pre-wrap;
	}

	a {
		text-decoration: none;
	}
	a {
		&:hover {
			text-decoration: underline;
		}
	}
`

const TabsContainer = styled.div`
	display: flex;
	gap: 0;
	margin-bottom: 12px;
	border-bottom: 1px solid #333;
`

const Tab = styled.div<{ $active: boolean }>`
	padding: 8px 16px;
	cursor: pointer;
	font-size: 12px;
	font-weight: 500;
	color: ${({ $active }) => ($active ? "var(--vscode-foreground)" : "var(--vscode-descriptionForeground)")};
	border-bottom: 2px solid ${({ $active }) => ($active ? "var(--vscode-textLink-foreground)" : "transparent")};
	transition: all 0.15s ease;

	&:hover {
		color: var(--vscode-foreground);
	}
`
