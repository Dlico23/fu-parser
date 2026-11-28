import { jest } from "@jest/globals";
import { confirmPdfCleanup, deleteImportedFolders, markPdfImport } from "./cleanup";

type TestDocument = { id: string; getFlag: (scope: string, key: string) => unknown };
type TestFolder = {
	_id: string;
	name: string;
	type: "Item" | "Actor";
	folder: TestFolder | null;
	depth: number;
	contents: TestDocument[];
	getFlag: (scope: string, key: string) => unknown;
	delete: () => Promise<TestFolder>;
};

const document = (id: string, originalFolder?: string): TestDocument => ({
	id,
	getFlag: (scope, key) =>
		scope === "fu-parser" && key === "pdfFolderId" ? originalFolder : undefined,
});

const folder = (
	id: string,
	type: "Item" | "Actor",
	owned: boolean,
	parent: TestFolder | null = null,
): TestFolder => {
	const result: TestFolder = {
		_id: id,
		name: id,
		type,
		folder: parent,
		depth: parent ? parent.depth + 1 : 1,
		contents: [],
		getFlag: (scope, key) => (scope === "fu-parser" && key === "pdfFolder" && owned ? true : undefined),
		delete: jest.fn(async () => result),
	};
	return result;
};

const deleteItems = jest.fn<(ids: string[]) => Promise<{ id: string }[]>>(async (ids) =>
	ids.map((id) => ({ id })),
);
const deleteActors = jest.fn<(ids: string[]) => Promise<{ id: string }[]>>(async (ids) =>
	ids.map((id) => ({ id })),
);

function setWorld(folders: TestFolder[], isGM = true, version = "14.371") {
	Object.defineProperty(globalThis, "game", {
		configurable: true,
		value: {
			user: { isGM }, folders: { contents: folders }, version,
			i18n: {
				localize: (key: string) => key,
				format: (key: string, values: Record<string, unknown>) => `${key}: ${Object.values(values).join(", ")}`,
			},
		},
	});
	Object.defineProperty(globalThis, "Item", { configurable: true, value: { deleteDocuments: deleteItems } });
	Object.defineProperty(globalThis, "Actor", { configurable: true, value: { deleteDocuments: deleteActors } });
}

beforeEach(() => {
	jest.clearAllMocks();
});

afterEach(() => {
	Reflect.deleteProperty(globalThis, "game");
	Reflect.deleteProperty(globalThis, "Item");
	Reflect.deleteProperty(globalThis, "Actor");
	Reflect.deleteProperty(globalThis, "foundry");
	Reflect.deleteProperty(globalThis, "Dialog");
	Reflect.deleteProperty(globalThis, "ui");
});

test.each(["14.371", "12.0"])("asks for confirmation before cleanup on Foundry %s", async (version) => {
	const root = folder("imported", "Item", true);
	root.contents.push(document("item", root._id));
	setWorld([root], true, version);
	const confirm = jest.fn<() => Promise<boolean | null>>().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
	const info = jest.fn();
	Object.defineProperty(globalThis, "foundry", { configurable: true, value: { applications: { api: { DialogV2: { confirm } } } } });
	Object.defineProperty(globalThis, "Dialog", { configurable: true, value: { confirm } });
	Object.defineProperty(globalThis, "ui", { configurable: true, value: { notifications: { info, error: jest.fn() } } });

	await confirmPdfCleanup(() => false);
	expect(deleteItems).not.toHaveBeenCalled();
	expect(root.delete).not.toHaveBeenCalled();
	await confirmPdfCleanup(() => false);
	expect(deleteItems).toHaveBeenCalledWith(["item"]);
	expect(info).toHaveBeenCalledWith("FUParser.Cleanup.Success: 1, 0, 1");
});

test("reports cleanup conflicts without deleting data", async () => {
	const root = folder("imported", "Item", true);
	root.contents.push(document("personal"));
	setWorld([root]);
	const error = jest.fn();
	Object.defineProperty(globalThis, "foundry", {
		configurable: true,
		value: { applications: { api: { DialogV2: { confirm: async () => true } } } },
	});
	Object.defineProperty(globalThis, "ui", { configurable: true, value: { notifications: { info: jest.fn(), error } } });
	const log = jest.spyOn(console, "error").mockImplementation(() => {});
	try {
		await confirmPdfCleanup(() => false);
		expect(error).toHaveBeenCalledWith(expect.stringContaining("untracked document"), { permanent: true });
		expect(root.delete).not.toHaveBeenCalled();
		expect(deleteItems).not.toHaveBeenCalled();
	} finally {
		log.mockRestore();
	}
});

test("refuses cleanup if a PDF import is running", async () => {
	setWorld([]);
	const warn = jest.fn();
	const confirm = jest.fn();
	Object.defineProperty(globalThis, "foundry", { configurable: true, value: { applications: { api: { DialogV2: { confirm } } } } });
	Object.defineProperty(globalThis, "ui", { configurable: true, value: { notifications: { warn } } });
	await confirmPdfCleanup(() => true);
	expect(warn).toHaveBeenCalledWith("FUParser.Cleanup.ImportRunning");
	expect(confirm).not.toHaveBeenCalled();
	expect(deleteItems).not.toHaveBeenCalled();
});

test("marks PDF documents without overwriting existing flags", () => {
	expect(markPdfImport({ folder: "weapons", flags: { other: { value: 1 }, "fu-parser": { existing: true } } })).toEqual({
		folder: "weapons",
		flags: { other: { value: 1 }, "fu-parser": { existing: true, pdfFolderId: "weapons" } },
	});
	expect(() => markPdfImport({ folder: "" })).toThrow("without its folder");
});

test("deletes tracked English and Italian imports, preserving reused folders and moved or personal documents", async () => {
	const english = folder("Core Rulebook Equipment", "Item", true);
	const englishWeapons = folder("Weapons", "Item", true, english);
	const italian = folder("Equipaggiamento Manuale Base", "Item", true);
	const bestiary = folder("Bestiario", "Actor", true);
	const shared = folder("Existing folder", "Item", false);
	const personal = folder("Personaggi Importati", "Actor", false);
	englishWeapons.contents.push(document("english-item", englishWeapons._id));
	italian.contents.push(document("italian-item", italian._id));
	bestiary.contents.push(document("beast", bestiary._id));
	shared.contents.push(document("import-in-shared", shared._id), document("moved-import", "old-folder"), document("personal-item"));
	personal.contents.push(document("personal-actor"));
	setWorld([english, englishWeapons, italian, bestiary, shared, personal]);

	await expect(deleteImportedFolders()).resolves.toEqual({ items: 3, actors: 1, folders: 4 });
	expect(deleteItems).toHaveBeenCalledWith(["english-item", "italian-item", "import-in-shared"]);
	expect(deleteActors).toHaveBeenCalledWith(["beast"]);
	expect(englishWeapons.delete).toHaveBeenCalledWith({ deleteSubfolders: false, deleteContents: false });
	expect(jest.mocked(englishWeapons.delete).mock.invocationCallOrder[0]).toBeLessThan(
		jest.mocked(english.delete).mock.invocationCallOrder[0],
	);
	expect(shared.delete).not.toHaveBeenCalled();
	expect(personal.delete).not.toHaveBeenCalled();
});

test.each(["document", "subfolder"])("refuses to delete an owned folder containing an untracked %s", async (kind) => {
	const root = folder("imported", "Item", true);
	const folders = [root];
	if (kind === "document") root.contents.push(document("personal"));
	else folders.push(folder("personal subfolder", "Item", false, root));
	setWorld(folders);

	await expect(deleteImportedFolders()).rejects.toThrow("untracked");
	expect(deleteItems).not.toHaveBeenCalled();
	expect(deleteActors).not.toHaveBeenCalled();
	expect(root.delete).not.toHaveBeenCalled();
});

test("does not infer ownership of legacy folders and requires a Gamemaster", async () => {
	const legacy = folder("Legacy equipment", "Item", false);
	legacy.contents.push(document("legacy"));
	setWorld([legacy]);
	await expect(deleteImportedFolders()).resolves.toEqual({ items: 0, actors: 0, folders: 0 });
	expect(legacy.delete).not.toHaveBeenCalled();

	setWorld([legacy], false);
	await expect(deleteImportedFolders()).rejects.toThrow("Gamemaster");
	expect(deleteItems).not.toHaveBeenCalled();
	expect(deleteActors).not.toHaveBeenCalled();
});

test("cleans only explicitly selected legacy folders and their contents", async () => {
	const root = folder("legacy-root", "Item", false);
	const child = folder("legacy-child", "Item", false, root);
	const personal = folder("Personaggi Importati", "Actor", false);
	child.contents.push(document("old-import"));
	personal.contents.push(document("personal-actor"));
	setWorld([root, child, personal]);

	await expect(deleteImportedFolders({ legacyFolderIds: ["legacy-root"] })).rejects.toThrow("untracked subfolder");
	expect(deleteItems).not.toHaveBeenCalled();
	await expect(deleteImportedFolders({ legacyFolderIds: ["legacy-root", "legacy-child"] })).resolves.toEqual({
		items: 1,
		actors: 0,
		folders: 2,
	});
	expect(deleteItems).toHaveBeenCalledWith(["old-import"]);
	expect(personal.delete).not.toHaveBeenCalled();
});

test("rejects unknown, duplicate, or already tracked legacy folder IDs before deleting anything", async () => {
	const root = folder("tracked", "Item", true);
	const legacy = folder("legacy", "Item", false);
	setWorld([root, legacy]);
	await expect(deleteImportedFolders({ legacyFolderIds: ["missing"] })).rejects.toThrow("missing or already tracked");
	await expect(deleteImportedFolders({ legacyFolderIds: ["tracked"] })).rejects.toThrow("missing or already tracked");
	await expect(deleteImportedFolders({ legacyFolderIds: ["legacy", "legacy"] })).rejects.toThrow("duplicates");
	expect(deleteItems).not.toHaveBeenCalled();
	expect(root.delete).not.toHaveBeenCalled();
	expect(legacy.delete).not.toHaveBeenCalled();
});

test("reports a refused document deletion and leaves folders intact", async () => {
	const root = folder("imported", "Item", true);
	root.contents.push(document("item", root._id));
	setWorld([root]);
	deleteItems.mockResolvedValueOnce([]);

	await expect(deleteImportedFolders()).rejects.toThrow("did not delete all");
	expect(root.delete).not.toHaveBeenCalled();
});
