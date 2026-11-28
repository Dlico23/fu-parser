import { FUItem, getFolder, saveImage } from "../../external/project-fu";
import { Beast, beastToFuActor } from "../../pdf/model/beast";
import { markPdfImport } from "./cleanup";

const toTitleCase = (str: string): string =>
	str
		.toLowerCase()
		.split(/\s+/)
		.map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
		.join(" ");

const toKebabCase = (str: string): string =>
	str
		.toLowerCase()
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/\s+/g, "-")
		.replace(/[^\w-]/g, "");

const usedImageNames = new Set<string>();
const uniqueImageName = (name: string): string => {
	let candidate = name;
	for (let n = 2; usedImageNames.has(candidate); n++) {
		candidate = `${name}-${n}`;
	}
	usedImageNames.add(candidate);
	return candidate;
};
import { Consumable, consumableToFuItem } from "../../pdf/model/consumable";
import { Weapon, weaponToFuItem } from "../../pdf/model/weapon";
import { Armor, armorToFuItem } from "../../pdf/model/armor";
import { Accessory, accessoryToFuItem } from "../../pdf/model/accessory";
import { Shield, shieldToFuItem } from "../../pdf/model/shield";
import { WeaponModule, weaponModuleToFuItem } from "../../pdf/model/weapon-module";
import { CampActivity, campActivityToFuItem } from "../../pdf/model/camp-activity";
import { Arcanum, arcanumToFuItem } from "../../pdf/model/arcanum";
import { Rule, ruleToFuItem } from "../../pdf/model/rule";

export const saveConsumables = async (
	categories: [string, Consumable[]][],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	for (const [category, consumables] of categories) {
		const folder = await getFolder([...folderNames, toTitleCase(category)], "Item", italian);
		if (folder) {
			for (const data of consumables) {
				const titleCaseName = toTitleCase(data.name);
				const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
				const payload: FUItem = consumableToFuItem(data, imagePath, folder._id, source);
				payload.name = titleCaseName;
				if (src) payload.img = src;
				await Item.create(markPdfImport(payload));
			}
		}
	}
};

export const saveWeapons = async (
	weapons: Weapon[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of weapons) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			if (src) {
				const payload: FUItem = weaponToFuItem(data, imagePath, folder._id, source);
				payload.name = titleCaseName;
				payload.img = src;
				await Item.create(markPdfImport(payload));
			}
		}
	}
};

export const saveArmors = async (
	armors: Armor[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of armors) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			const payload: FUItem = armorToFuItem(data, imagePath, folder._id, source);
			payload.name = titleCaseName;
			if (src) payload.img = src;
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveAccessories = async (
	accessories: Accessory[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	for (const data of accessories) {
		const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
		if (folder) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			const payload: FUItem = accessoryToFuItem(data, imagePath, folder._id, source);
			payload.name = titleCaseName;
			if (src) payload.img = src;
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveShields = async (
	shields: Shield[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of shields) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			const payload: FUItem = shieldToFuItem(data, imagePath, folder._id, source);
			payload.name = titleCaseName;
			if (src) payload.img = src;
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveWeaponModules = async (
	weaponModules: WeaponModule[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of weaponModules) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			if (src) {
				const payload: FUItem = weaponModuleToFuItem(data, imagePath, folder._id, source);
				payload.name = titleCaseName;
				payload.img = src;
				await Item.create(markPdfImport(payload));
			}
		}
	}
};

export const saveCampActivities = async (
	campActivities: CampActivity[],
	source: string,
	folderNames: readonly string[],
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of campActivities) {
			const payload: FUItem = campActivityToFuItem(data, folder._id, source);
			payload.name = toTitleCase(data.name);
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveArcana = async (
	arcana: Arcanum[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	const folder = await getFolder(folderNames.map(toTitleCase), "Item", italian);
	if (folder) {
		for (const data of arcana) {
			const titleCaseName = toTitleCase(data.name);
			const src = await saveImage(data.image, toKebabCase(data.name) + ".png", imagePath);
			const payload: FUItem = arcanumToFuItem(data, imagePath, folder._id, source);
			payload.name = titleCaseName;
			if (src) payload.img = src;
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveRules = async (
	rules: Rule[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	for (const data of rules) {
		const path = data.category ? [...folderNames, toTitleCase(data.category)] : folderNames;
		const folder = await getFolder(path.map(toTitleCase), "Item", italian);
		if (folder) {
			const payload: FUItem = ruleToFuItem(data, imagePath, folder._id, source);
			payload.name = toTitleCase(data.name);
			await Item.create(markPdfImport(payload));
		}
	}
};

export const saveBeasts = async (
	beasts: Beast[],
	source: string,
	folderNames: readonly string[],
	imagePath: string,
	italian = false,
) => {
	for (const b of beasts) {
		const subfolder = b.rank === "companion" ? "Companion" : toTitleCase(b.type);
		const folder = await getFolder([...folderNames.map(toTitleCase), subfolder], "Actor", italian);
		if (folder) {
			const titleCaseName = toTitleCase(b.name);
			const kebabName = toKebabCase(b.name);
			const imageName = uniqueImageName(kebabName);
			const [payload, otherItems, equipment] = beastToFuActor(b, imagePath, folder._id, source, imageName);
			payload.name = titleCaseName;
			const src = await saveImage(b.image, imageName + ".png", imagePath);
			if (src) {
				payload.img = src;
				if (payload.prototypeToken) payload.prototypeToken.texture.src = src;
			}
			const actor = await Actor.create(markPdfImport(payload));
			await actor.rest(true);

			await actor.createEmbeddedDocuments("Item", otherItems);
			await actor.createEmbeddedDocuments("Item", equipment);
		}
	}
};
