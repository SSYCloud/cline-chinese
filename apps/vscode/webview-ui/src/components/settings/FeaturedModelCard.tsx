import React from "react"
import styled from "styled-components"
import { AccountServiceClient } from "@/services/grpc-client"

interface FeaturedModelCardProps {
	displayName: string
	description?: string
	onClick: () => void
	isSelected: boolean
	label?: string
}

const CardContainer = styled.div<{ $isSelected: boolean }>`
	padding: 2px 4px;
	margin-bottom: 2px;
	border-radius: 3px;
	border: 1px solid var(--vscode-textLink-foreground);
	opacity: ${(props) => (props.$isSelected ? 1 : 0.6)};
	cursor: pointer;

	&:hover {
		background-color: var(--vscode-list-hoverBackground);
		opacity: 1;
	}
`

const ModelHeader = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
`

const ModelName = styled.div`
	font-weight: 500;
	font-size: 12px;
	line-height: 1.2;
`

const Label = styled.span`
	font-size: 10px;
	color: var(--vscode-textLink-foreground);
	text-transform: uppercase;
	letter-spacing: 0.5px;
	font-weight: 500;
`

const Description = styled.div`
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	overflow-wrap: anywhere;
	font-size: 11px;
	color: var(--vscode-descriptionForeground);
	line-height: 1.2;
`

const FeaturedModelCard: React.FC<FeaturedModelCardProps> = ({ displayName, description, onClick, isSelected, label }) => {
	return (
		<CardContainer $isSelected={isSelected} onClick={onClick}>
			<ModelHeader>
				<ModelName>{displayName}</ModelName>
				{label && <Label>{label}</Label>}
			</ModelHeader>
			{description && <Description title={description}>{description}</Description>}
		</CardContainer>
	)
}

export const Lure = ({ from }: { from: string }) => {
	const handleClick = async () => {
		await AccountServiceClient.shengSuanYunLoginClicked({ from: from }).catch((error) => {
			console.error("Failed to log in to ShengSuanYun during onboarding:", error)
		})
	}
	return (
		<CardContainer $isSelected={true}>
			<p className="my-2 text-foreground text-sm">
				仅支持点击{" "}
				<span className="text-link cursor-pointer" onClick={handleClick}>
					“此处”
				</span>{" "}
				新注册的用户领取免费体验key。
			</p>
		</CardContainer>
	)
}

export default FeaturedModelCard
