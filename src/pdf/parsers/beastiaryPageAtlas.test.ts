import { stringToken, watermark } from "../arbs/output";
import { beastiaryFUNF } from "./beastiaryPageAtlas";
import { isResult } from "./lib";

test.each(["•", "-"])("parses Natural Fantasy bestiary separator %s", (separator) => {
	const icon = "FabulaUltimaicons-Regular";
	const section = "Antonio-Bold";
	const page = [
		stringToken("1"),
		stringToken("W", "BodoniOrnamentsITCTT"),
		stringToken("Test Creature", section),
		stringToken("Lv 5", "Antonio-Regular"),
		stringToken(separator, icon),
		stringToken("BEAST", "Antonio-Regular"),
		stringToken("Traits:", "PTSans-NarrowBold"),
		stringToken("Test traits.", "PTSans-Narrow"),
		...["DEX d8", "INS d8", "MIG d8", "WLP d8", "HP", "40"].map((s) => stringToken(s, section)),
		stringToken(separator, icon),
		...["20", "MP", "20", "Init. 8", "DEF 10", "M. DEF 10"].map((s) => stringToken(s, section)),
		...Array.from({ length: 9 }, () => stringToken("p", icon)),
		watermark,
	];
	const results = beastiaryFUNF([page, 0]).filter(isResult);
	expect(results).toHaveLength(1);
	expect(results[0].result[0][0].name).toBe("Test Creature");
});
