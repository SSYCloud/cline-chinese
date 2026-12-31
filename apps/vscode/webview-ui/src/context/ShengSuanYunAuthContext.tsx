import type { RouterProvider } from "@shared/routerAccounts"
import { useCallback, useState } from "react"
import { AccountServiceClient } from "@/services/grpc-client"

export const useSignIn = (provider: RouterProvider = "shengsuanyun") => {
	const [isLoginLoading, setIsLoading] = useState(false)
	const handleSignIn = useCallback(async () => {
		setIsLoading(true)
		try {
			await AccountServiceClient.shengSuanYunLoginClicked({ cogFoundry: provider === "cogfoundry" })
		} catch (error) {
			console.error(`Failed to open ${provider} login:`, error)
		} finally {
			setIsLoading(false)
		}
	}, [provider])
	return { isLoginLoading, handleSignIn }
}
