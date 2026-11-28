import { jest } from "@jest/globals";
import { getFolder } from "./project-fu";

test("keeps each folder path in its PDF language across interleaved creation", async () => {
	let resumeItalian!: () => void;
	const italianBlocked = new Promise<void>((resolve) => (resumeItalian = resolve));
	let italianStarted!: () => void;
	const started = new Promise<void>((resolve) => (italianStarted = resolve));
	const created: { name: string; type: string; folder?: string; flags?: Record<string, unknown> }[] = [];

	Object.defineProperty(globalThis, "game", {
		configurable: true,
		value: { folders: { find: () => null } },
	});

	Object.defineProperty(globalThis, "Folder", {
		configurable: true,
		value: {
			create: async (data: { name: string; type: string; folder?: string; flags?: Record<string, unknown> }) => {
				created.push(data);
				if (data.name === "Equipaggiamento Manuale Base") {
					italianStarted();
					await italianBlocked;
				}
				return { ...data, _id: data.name, getSubfolders: () => [] };
			},
		},
	});

	try {
		const italian = getFolder(["Core Rulebook Equipment", "Weapons"], "Item", true);
		await started;
		await getFolder(["Core Rulebook Equipment", "Weapons"], "Item", false);
		resumeItalian();
		await italian;

		expect(created).toEqual([
			{ name: "Equipaggiamento Manuale Base", type: "Item", flags: { "fu-parser": { pdfFolder: true } } },
			{ name: "Core Rulebook Equipment", type: "Item", flags: { "fu-parser": { pdfFolder: true } } },
			{
				name: "Weapons",
				type: "Item",
				folder: "Core Rulebook Equipment",
				flags: { "fu-parser": { pdfFolder: true } },
			},
			{
				name: "Armi",
				type: "Item",
				folder: "Equipaggiamento Manuale Base",
				flags: { "fu-parser": { pdfFolder: true } },
			},
		]);
	} finally {
		Reflect.deleteProperty(globalThis, "game");
		Reflect.deleteProperty(globalThis, "Folder");
	}
});

test("reuses an existing folder without claiming it was created by the importer", async () => {
	const existing = { _id: "existing", name: "Core Rulebook Equipment", type: "Item" };
	const create = jest.fn();
	Object.defineProperty(globalThis, "game", {
		configurable: true,
		value: { folders: { find: () => existing } },
	});
	Object.defineProperty(globalThis, "Folder", { configurable: true, value: { create } });

	try {
		expect(await getFolder(["Core Rulebook Equipment"], "Item")).toBe(existing);
		expect(create).not.toHaveBeenCalled();
		expect(existing).not.toHaveProperty("flags");
	} finally {
		Reflect.deleteProperty(globalThis, "game");
		Reflect.deleteProperty(globalThis, "Folder");
	}
});
