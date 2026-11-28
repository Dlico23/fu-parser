export const PDF_IMPORT_SCOPE = "fu-parser";
export const PDF_FOLDER_FLAG = "pdfFolder";
const PDF_DOCUMENT_FOLDER_FLAG = "pdfFolderId";

export const pdfFolderFlags = () => ({ [PDF_IMPORT_SCOPE]: { [PDF_FOLDER_FLAG]: true } });

let cleanupInProgress = false;
export const isPdfCleanupRunning = () => cleanupInProgress;

export async function confirmPdfCleanup(isImportRunning: () => boolean): Promise<void> {
	if (cleanupInProgress) return;
	cleanupInProgress = true;
	try {
		if (isImportRunning()) {
			ui.notifications.warn(game.i18n.localize("FUParser.Cleanup.ImportRunning"));
			return;
		}
		const title = game.i18n.localize("FUParser.Cleanup.Title");
		const content = game.i18n.localize("FUParser.Cleanup.Content");
		const confirmed = Number(game.version.split(".")[0]) >= 13
			? await foundry.applications.api.DialogV2.confirm({ window: { title }, content, modal: true, rejectClose: false })
			: await Dialog.confirm({ title, content, defaultYes: false });
		if (!confirmed) return;
		if (isImportRunning()) {
			ui.notifications.warn(game.i18n.localize("FUParser.Cleanup.ImportRunning"));
			return;
		}
		const result = await deleteImportedFolders();
		ui.notifications.info(game.i18n.format("FUParser.Cleanup.Success", result));
	} catch (error) {
		console.error("PDF cleanup failed", error);
		ui.notifications.error(
			game.i18n.format("FUParser.Cleanup.Error", { error: error instanceof Error ? error.message : String(error) }),
			{ permanent: true },
		);
	} finally {
		cleanupInProgress = false;
	}
}

export function markPdfImport<T extends { folder?: string; flags?: Record<string, Record<string, unknown>> }>(
	data: T,
): T {
	if (!data.folder) throw new Error("Cannot track a PDF import without its folder.");
	return {
		...data,
		flags: {
			...data.flags,
			[PDF_IMPORT_SCOPE]: { ...data.flags?.[PDF_IMPORT_SCOPE], [PDF_DOCUMENT_FOLDER_FLAG]: data.folder },
		},
	};
}

export async function deleteImportedFolders(
	{ legacyFolderIds = [] }: { legacyFolderIds?: readonly string[] } = {},
): Promise<{ items: number; actors: number; folders: number }> {
	if (!game.user.isGM) throw new Error("Only a Gamemaster can delete PDF imports.");
	if (!Array.isArray(legacyFolderIds) || legacyFolderIds.some((id) => typeof id !== "string" || !id)) {
		throw new Error("Legacy folder IDs must be a list of non-empty strings.");
	}

	const folders = game.folders.contents.filter((folder) => folder.type === "Item" || folder.type === "Actor");
	const legacyIds = new Set(legacyFolderIds);
	if (legacyIds.size !== legacyFolderIds.length) throw new Error("Legacy folder IDs must not contain duplicates.");
	for (const id of legacyIds) {
		const folder = folders.find((entry) => entry._id === id);
		if (!folder || folder.getFlag(PDF_IMPORT_SCOPE, PDF_FOLDER_FLAG) === true) {
			throw new Error(`Legacy folder "${id}" is missing or already tracked.`);
		}
	}
	const owned = folders.filter(
		(folder) => folder.getFlag(PDF_IMPORT_SCOPE, PDF_FOLDER_FLAG) === true || legacyIds.has(folder._id),
	);
	const ownedIds = new Set(owned.map((folder) => folder._id));
	const imported = { Item: [] as string[], Actor: [] as string[] };
	const conflicts: string[] = [];

	for (const folder of folders) {
		if (folder.folder && ownedIds.has(folder.folder._id) && !ownedIds.has(folder._id)) {
			conflicts.push(`untracked subfolder "${folder.name}"`);
		}
		for (const document of folder.contents) {
			if (legacyIds.has(folder._id) || document.getFlag(PDF_IMPORT_SCOPE, PDF_DOCUMENT_FOLDER_FLAG) === folder._id) {
				if (folder.type === "Item") imported.Item.push(document.id);
				else if (folder.type === "Actor") imported.Actor.push(document.id);
			} else if (ownedIds.has(folder._id)) {
				conflicts.push(`untracked document in "${folder.name}"`);
			}
		}
	}

	if (conflicts.length) {
		throw new Error(`Cannot delete PDF import folders: ${conflicts.join(", ")}. Move or review them first.`);
	}

	for (const [ids, documentClass] of [
		[imported.Item, Item],
		[imported.Actor, Actor],
	] as const) {
		if (ids.length && (await documentClass.deleteDocuments(ids)).length !== ids.length) {
			throw new Error("Foundry did not delete all tracked PDF documents.");
		}
	}
	for (const folder of owned.sort((a, b) => b.depth - a.depth)) {
		if (!(await folder.delete({ deleteSubfolders: false, deleteContents: false }))) {
			throw new Error(`Foundry did not delete PDF import folder "${folder.name}".`);
		}
	}
	return { items: imported.Item.length, actors: imported.Actor.length, folders: owned.length };
}
