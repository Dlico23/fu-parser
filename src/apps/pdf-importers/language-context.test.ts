import { jest } from "@jest/globals";
import "../../common/common";
import type { Token } from "../../pdf/lexers/token";
import type { Beast } from "../../pdf/model/beast";
import type { ParseResult } from "../import-pdf";

const getFolder = jest.fn<(...args: unknown[]) => Promise<{ _id: string }>>(async () => ({ _id: "folder" }));
const saveImage = jest.fn(async () => "images/test.png");
jest.unstable_mockModule("../../external/project-fu", () => ({ getFolder, saveImage }));

const descriptionFrom = (tokens: Token[]) => (tokens[0] as Extract<Token, { kind: "String" }>).string;
const makeBeast = (description: string): Beast => ({
	name: "Caster",
	image: { width: 1, height: 1 },
	rank: "soldier",
	level: 1,
	type: "beast",
	description: "",
	traits: "",
	attributes: { dex: 8, ins: 8, mig: 8, wlp: 8, maxHp: 10, crisis: 5, maxMp: 10, init: 8, def: 8, mdef: 8 },
	resists: {
		physical: "N",
		air: "N",
		bolt: "N",
		dark: "N",
		earth: "N",
		fire: "N",
		ice: "N",
		light: "N",
		poison: "N",
	},
	immunities: [],
	equipment: null,
	attacks: [],
	spells: [
		{
			name: "Spell",
			accuracy: { primary: "DEX", secondary: "INS", bonus: 0 },
			mp: "5",
			target: "One creature",
			duration: "Instant",
			description,
		},
	],
	otherActions: [],
	specialRules: [],
});

jest.unstable_mockModule("../../pdf/parsers/beastiaryPage", () => ({
	beastiaryFUCR: (input: [Token[], number]) => [{ result: [[makeBeast(descriptionFrom(input[0]))], input] }],
}));
jest.unstable_mockModule("../../pdf/item-parsers/page-parser", () => ({
	parsePage: (tokens: Token[]) => {
		const description = descriptionFrom(tokens);
		return new Map<string, unknown[]>([
			[
				"WEAPON",
				[
					{
						image: { width: 1, height: 1 },
						name: "Weapon",
						martial: false,
						cost: 100,
						damage: 5,
						accuracy: { primary: "DEX", secondary: "MIG", bonus: 0 },
						damageType: "fire",
						hands: "one-handed",
						melee: "melee",
						category: "sword",
						description,
					},
				],
			],
			["CAMP ACTIVITY", [{ name: "Activity", description }]],
		]);
	},
}));

const { importItems } = await import("./import-items");
const { importCoreBestiary } = await import("./import-core-rulebook");

const successes = (results: ParseResult[]) =>
	results.filter((r): r is Extract<ParseResult, { type: "success" }> => r.type === "success");

test("overlapping Italian and English imports retain descriptions, spell damage, and save language", async () => {
	let resumeItalian!: () => void;
	const blocked = new Promise<void>((resolve) => (resumeItalian = resolve));
	const withDescription =
		(description: string, wait: Promise<void>) =>
		async <R>(_page: number, f: (tokens: Token[]) => Promise<R>): Promise<[R, () => boolean]> => {
			await wait;
			return [await f([{ kind: "String", string: description, font: "test" }]), () => true];
		};
	const italian = withDescription("Infligge (HR + 5) danni da fuoco. Ignora le Resistenze.", blocked);
	const english = withDescription("Deal (HR + 5) fire damage and ignore Resistances.", Promise.resolve());
	const itemsCreated: unknown[] = [];
	const actorsCreated: unknown[] = [];
	const embedded: unknown[][] = [];
	Object.defineProperty(globalThis, "Item", {
		configurable: true,
		value: { create: async (item: unknown) => void itemsCreated.push(item) },
	});
	Object.defineProperty(globalThis, "Actor", {
		configurable: true,
		value: {
			create: async (actor: unknown) => {
				actorsCreated.push(actor);
				return {
					rest: async () => {},
					createEmbeddedDocuments: async (_type: string, items: unknown[]) => void embedded.push(items),
				};
			},
		},
	});

	try {
		getFolder.mockClear();
		const italianItemsPending = importItems(italian, "FUHF", true);
		const italianBeastsPending = importCoreBestiary(italian, true);
		const [englishItems, englishBeasts] = await Promise.all([
			importItems(english, "FUHF", false),
			importCoreBestiary(english, false),
		]);
		resumeItalian();
		const [italianItems, italianBeasts] = await Promise.all([italianItemsPending, italianBeastsPending]);

		await Promise.all([
			successes(italianItems)[0].save("italian"),
			successes(englishItems)[0].save("english"),
			successes(italianItems)[1].save("italian"),
			successes(englishItems)[1].save("english"),
			successes(italianBeasts)[0].save("italian"),
			successes(englishBeasts)[0].save("english"),
		]);

		expect(getFolder).toHaveBeenCalledWith(["High Fantasy Equipment", "Weapons"], "Item", true);
		expect(getFolder).toHaveBeenCalledWith(["High Fantasy Equipment", "Weapons"], "Item", false);
		expect(getFolder).toHaveBeenCalledWith(["Camp Activities"], "Item", true);
		expect(getFolder).toHaveBeenCalledWith(["Camp Activities"], "Item", false);
		expect(getFolder).toHaveBeenCalledWith(["Beastiary", "Beast"], "Actor", true);
		expect(getFolder).toHaveBeenCalledWith(["Beastiary", "Beast"], "Actor", false);
		expect(itemsCreated).toHaveLength(4);
		expect(actorsCreated).toHaveLength(2);
		for (const document of [...itemsCreated, ...actorsCreated]) {
			expect(document).toEqual(expect.objectContaining({ flags: { "fu-parser": { pdfFolderId: "folder" } } }));
		}
		expect(itemsCreated).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					type: "weapon",
					system: expect.objectContaining({
						description: "Infligge (TM + 5) danni da fuoco. Ignora le Resistenze.",
					}),
				}),
				expect.objectContaining({
					type: "weapon",
					system: expect.objectContaining({
						description: "Deal (HR + 5) fire damage and ignore Resistances.",
					}),
				}),
			]),
		);
		for (const description of [
			"Infligge (TM + 5) danni da fuoco. Ignora le Resistenze.",
			"Deal (HR + 5) fire damage and ignore Resistances.",
		]) {
			expect(embedded).toEqual(
				expect.arrayContaining([
					expect.arrayContaining([
						expect.objectContaining({
							type: "spell",
							system: expect.objectContaining({
								description,
								traits: ["ignore-resistances"],
								rollInfo: expect.objectContaining({
									damage: { hasDamage: { value: true }, value: 5, type: { value: "fire" } },
								}),
							}),
						}),
					]),
				]),
			);
		}
	} finally {
		Reflect.deleteProperty(globalThis, "Item");
		Reflect.deleteProperty(globalThis, "Actor");
	}
});
