import { execFile } from "node:child_process"
import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { promisify } from "node:util"
import { parseAddedLines, type TestFileAccess } from "./library"

const run = promisify(execFile)
const MAX_GIT_OUTPUT_BYTES = 32 * 1024 * 1024

async function git(root: string, args: string[]): Promise<string> {
	try {
		const { stdout } = await run("git", args, { cwd: root, maxBuffer: MAX_GIT_OUTPUT_BYTES })
		return stdout
	} catch (error) {
		throw new Error(`git ${args[0]} failed: ${error instanceof Error ? error.message : String(error)}`)
	}
}

async function listTrackedAndUntracked(root: string): Promise<string[]> {
	const stdout = await git(root, ["ls-files", "--cached", "--others", "--exclude-standard"])
	return stdout.split("\n").filter(Boolean)
}

export function createTestFileAccess(root: string): TestFileAccess {
	return {
		list: () => listTrackedAndUntracked(root),
		read: (file) => readFile(path.resolve(root, file), "utf8"),
		write: (file, text) => writeFile(path.resolve(root, file), text, "utf8"),
	}
}

/** Lines added relative to HEAD, staged or not; untracked files count as fully added. */
export async function changedLines(root: string): Promise<Map<string, Set<number> | true>> {
	const lines: Map<string, Set<number> | true> = new Map(
		parseAddedLines(await git(root, ["diff", "--unified=0", "HEAD", "--"])),
	)
	const untracked = await git(root, ["ls-files", "--others", "--exclude-standard"])
	for (const file of untracked.split("\n").filter(Boolean)) lines.set(file, true)
	return lines
}
