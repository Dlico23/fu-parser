import { getFolder } from "./project-fu";

test("keeps each folder path in its PDF language across interleaved creation", async () => {
	let resumeItalian!: () => void;
	const italianBlocked = new Promise<void>((resolve) => (resumeItalian = resolve));
	let italianStarted!: () => void;
	const started = new Promise<void>((resolve) => (italianStarted = resolve));
	const created: { name: string; type: string; folder?: string }[] = [];

	Object.defineProperty(globalThis, "game", {
		configurable: true,
		value: { folders: { find: () => null } },
	});
	Object.defineProperty(globalThis, "Folder", {
		configurable: true,
		value: {
			create: async (data: { name: string; type: string; folder?: string }) => {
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
			{ name: "Equipaggiamento Manuale Base", type: "Item" },
			{ name: "Core Rulebook Equipment", type: "Item" },
			{ name: "Weapons", type: "Item", folder: "Core Rulebook Equipment" },
			{ name: "Armi", type: "Item", folder: "Equipaggiamento Manuale Base" },
		]);
	} finally {
		Reflect.deleteProperty(globalThis, "game");
		Reflect.deleteProperty(globalThis, "Folder");
	}
});
