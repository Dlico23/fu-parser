import { imageToken, stringToken } from "../arbs/output";
import { ItemWithImageToken, StringToken } from "../lexers/token";
import { parseWeapon } from "./weapon-parser";
import { parseWeaponModule } from "./weapon-module-parser";

const item = (strings: StringToken[]): ItemWithImageToken => ({
	image: imageToken({ width: 0, height: 0 }),
	strings,
});

test.each([
	["English without bonus", false, null, false, false],
	["Italian martial weapon with bonus", true, "+2", true, false],
	["English zero bonus with fixed category", false, "0", false, true],
	["Italian negative bonus with fixed category", true, "-1", true, true],
] as const)("%s uses the same accuracy for weapons and modules", (_name, italian, bonus, martial, fixedCategory) => {
	const row = (withMartial: boolean) => [
		stringToken("Test"),
		...(withMartial ? [stringToken("W", "Type3")] : []),
		stringToken("100 z"),
		stringToken("("),
		stringToken(italian ? " DES + VIG " : " DEX + MIG "),
		stringToken(")"),
		...(bonus === null ? [] : [stringToken(bonus)]),
		stringToken("("),
		stringToken(italian ? "TM + 5" : "HR + 5"),
		stringToken(")"),
		stringToken(italian ? "fuoco" : "fire"),
	];
	const category = stringToken(italian ? "Spada" : "Sword");
	const separator = stringToken("•");
	const distance = stringToken(italian ? "Mischia" : "Melee");
	const weapon = parseWeapon(
		item([
			...row(martial),
			...(fixedCategory ? [] : [category, separator]),
			stringToken(italian ? "Una mano" : "One-handed"),
			separator,
			distance,
			separator,
			stringToken("No Quality."),
		]),
		fixedCategory ? "Sword" : "",
	);
	const module = parseWeaponModule(
		item([...row(false), category, separator, distance, separator, stringToken("No Quality.")]),
	);
	const accuracy = { primary: "DEX", secondary: "MIG", bonus: bonus === null ? 0 : Number(bonus) };
	expect(weapon).toMatchObject({
		martial,
		accuracy,
		damage: 5,
		damageType: "fire",
		category: "sword",
		hands: "one-handed",
		melee: "melee",
	});
	expect(module).toMatchObject({
		accuracy,
		damage: 5,
		damageType: "fire",
		category: "sword",
		moduleType: "melee",
	});
});

test.each([
	["Shield module", "this module enabled cannot have other qualities."],
	["modulo Scudo", "il modulo abilitato non può avere altre qualità."],
])("preserves the separate %s format", (label, description) => {
	const module = parseWeaponModule(
		item([
			stringToken("Test shield"),
			stringToken("100 z"),
			stringToken("•"),
			stringToken(label, "PTSans-NarrowBold"),
			stringToken(description, "PTSans-Narrow"),
		]),
	);
	expect(module).toMatchObject({
		moduleType: "shield",
		accuracy: { primary: "DEX", secondary: "INS", bonus: 0 },
		isComplex: true,
	});
});
