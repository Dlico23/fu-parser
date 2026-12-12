import { imageToken, stringToken, watermark } from "../arbs/output";
import { Token } from "../lexers/token";
import { ItalianBook, normalizeItalianTokens } from "../locale/it";
import { beastiaryFUCR } from "./beastiaryPage";
import { beastiaryFUHF, beastiaryFUTF, beastiaryFUNF } from "./beastiaryPageAtlas";
import { isResult } from "./lib";

const icon = "FabulaUltimaicons-Regular";
const section = "Antonio-Bold";
const level = "Antonio-Regular";
const bold = "PTSans-NarrowBold";
const narrow = "PTSans-Narrow";

const resistances = () => [
	stringToken("p", icon),
	stringToken("a", "Type3"),
	stringToken("VU"),
	stringToken("b", "Glyphter"),
	stringToken("b", "Glyphter"),
	stringToken("RS"),
	stringToken("p", icon),
	stringToken("e", "Type3"),
	stringToken("IM"),
	stringToken("p", icon),
	stringToken("i", "Type3"),
	stringToken("AB"),
	stringToken("p", icon),
	stringToken("p", icon),
];

const page = (book: ItalianBook, italian: boolean, separator: string, wingdings: boolean): Token[] => {
	const sep = () => (italian && wingdings ? stringToken("x", "Wingdings-Regular") : stringToken(separator, icon));
	const prefix =
		book === "FUCR"
			? [imageToken({ width: 0, height: 0 })]
			: [stringToken("1"), stringToken("W", "BodoniOrnamentsITCTT")];
	return [
		...prefix,
		stringToken("Test Creature", section),
		stringToken(italian ? "Liv 5" : "Lv 5", level),
		sep(),
		stringToken(italian ? "BESTIA" : "BEAST", level),
		stringToken(italian ? "Descrizione." : "Description.", narrow),
		stringToken(italian ? "Tratti:" : "Traits:", bold),
		stringToken(italian ? "Tratti della creatura." : "Creature traits.", narrow),
		...[
			italian ? "DES d8" : "DEX d8",
			italian ? "INT d8" : "INS d8",
			italian ? "VIG d8" : "MIG d8",
			italian ? "VOL d8" : "WLP d8",
			italian ? "PV" : "HP",
			"40",
		].map((s) => stringToken(s, section)),
		sep(),
		...[
			"20",
			italian ? "PM" : "MP",
			"20",
			italian ? "Iniz. 8" : "Init. 8",
			italian ? "DIF 10" : "DEF 10",
			italian ? "D.MAG 10" : book === "FUCR" ? "M.DEF 10" : "M. DEF 10",
		].map((s) => stringToken(s, section)),
		...resistances(),
		watermark,
	];
};

const cases = [
	["Core Rulebook", "FUCR", beastiaryFUCR, "•", false],
	["High Fantasy", "FUHF", beastiaryFUHF, "•", false],
	["Techno Fantasy", "FUTF", beastiaryFUTF, "-", false],
	["Natural Fantasy with Wingdings", "FUNF", beastiaryFUNF, "•", true],
	["Natural Fantasy with dash", "FUNF", beastiaryFUNF, "-", false],
] as const;

test.each(cases)(
	"%s parses the same resistance glyphs in English and Italian",
	(_name, book, parser, separator, wingdings) => {
		const expected = {
			physical: "N",
			air: "VU",
			bolt: "RS",
			dark: "N",
			earth: "IM",
			fire: "N",
			ice: "AB",
			light: "N",
			poison: "N",
		};
		for (const italian of [false, true]) {
			const tokens = page(book, italian, separator, wingdings);
			const results = parser([italian ? normalizeItalianTokens(tokens, book) : tokens, 0]).filter(isResult);
			expect(results).toHaveLength(1);
			const beast = results[0].result[0][0];
			expect(beast.resists).toEqual(expected);
			expect(beast.description).toBe(italian ? "Descrizione." : "Description.");
		}
	},
);

test.each([cases[0], cases[1]])("%s rejects an invalid affinity", (_name, book, parser, separator, wingdings) => {
	const tokens = page(book, true, separator, wingdings);
	const invalid = tokens.find((token) => token.kind === "String" && token.string === "VU");
	if (invalid?.kind === "String") invalid.string = "???";
	expect(parser([normalizeItalianTokens(tokens, book), 0]).filter(isResult)).toHaveLength(0);
});
