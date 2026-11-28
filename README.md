# Fabula Ultima importer

This [Foundry Virtual Tabletop](https://foundryvtt.com/) module is designed to work with [Unofficial Fabula Ultima System](https://github.com/League-of-Fabulous-Developers/FoundryVTT-Fabula-Ultima).  It adds buttons for importing data from:
1. a pdf of [Fabula Ultima](https://www.needgames.it/fabula-ultima-en/) by [Need Games](https://www.needgames.it/), either in english (watermarked by DriveThruRPG) or in italian (bought from Need Games)
2. [Fultimator!](https://fabula-ultima-helper.web.app/)

## Installation

1. Open the Foundry Setup screen and navigate to the "Add-on Modules" tab.
2. Click the "Install Module" button on the bottom left.
3. Paste `https://github.com/Dlico23/fu-parser/releases/latest/download/module.json` into the "Manifest URL:" field on the bottom. **Temporary link, for testing only.** (Official link, disabled during the test: ~~`https://github.com/xeqi/fu-parser/releases/latest/download/module.json`~~)
4. Click "Install".
5. Launch a game world and go to Game Settings > Manage Modules and enable the module.

## PDF Import

It will currently import and create Items and Actors for:
* Armor, Accessories, Shields, Weapons, Weapon Modules
* Consumable Items
* Bestiary
* Camp Activities, Arcana and Rules, from the english books that include them

Names and descriptions remain in the PDF's language. Changing the Foundry interface language does not by itself translate imported documents; importing both editions creates separate entries.
English and Italian PDFs use the same parsing and import pipeline, with language-specific normalization and mappings for their different formats.

For both languages, 16x16 images are enlarged to 256x256 without smoothing so pixel-art icons remain sharp; no new detail is added. Other image sizes are left unchanged. This applies when images are imported, not automatically when the module is updated.

### Instructions

1. Install the module and confirm it shows up in "Add-on Modules" on the setup page.
2. Launch a game world and go to Game Settings > Manage Modules and enable the module.
3. Once enabled go to the Game Settings menu and there will be a "FU Importer" heading with an "Import PDF" button.
4. Choose the book type (Core Rulebook, High Fantasy Atlas, Techno Fantasy Atlas, Natural Fantasy Atlas or Bestiary Vol.1), provide the pdf and determine the directories you would like to save extracted actor and item images. The book types are the same for every language: an italian pdf is recognized automatically, including the Natural Fantasy bestiary.
5. Review the parse information provided.
6. Click on "Import Data"

### Removing PDF imports

As a Gamemaster, with no import running, use **Settings > FU Importer > Remove PDF Imports** and confirm the warning. Alternatively, run this in the Foundry browser console:

```js
await game.modules.get("fu-parser").api.deleteImportedFolders()
```

This permanently removes tracked PDF-imported Items and Actors that are still in their original folders, and folders created by the importer. It returns counts of deleted documents and folders. A reused folder is kept; tracked documents inside it are removed. A document moved elsewhere is kept. Copies that retain the import flag and remain in the original folder are treated as imports. Untracked documents or subfolders inside a tracked folder stop cleanup before deletion. Review the contents and back up anything you need first. Compendiums, Fultimator characters outside these folders, PDFs, and image files are not removed.

Imports made before this feature have no tracking flags and are ignored by default. To remove them, manually review every affected folder and subfolder and pass their exact IDs explicitly:

```js
await game.modules.get("fu-parser").api.deleteImportedFolders({ legacyFolderIds: ["folder-id", "subfolder-id"] })
```

This also removes **all** documents in the selected legacy folders, as well as other tracked imports eligible under the rules above. Never include a folder containing personal data. Every legacy subfolder must be listed; missing or already-tracked IDs are rejected. If deletion fails after it starts, some documents may already be gone: inspect the remaining world before retrying.

### Debugging

This project is still in its early days.  Chances are your pdf will not work. Bad parses should provide a list of failed parses in the preview output. That information could be useful to compare against the parsers and determine what fix needs to occur.

## Fultimator Import

Fultimator provides a json export file for npcs and player characters.  This file can be used to import data into your world.

NPCs with equipment require that an item with the same name exists in your foundry world.  The built in ones should be available if the pdf import was used.  An italian pdf creates items with italian names, so they only match Fultimator equipment with the same names.

Armor, shield and accessory defense and initiative values and their modifiers must be integers. Invalid values are reported rather than rounded.

### Instructions 
![FultimatorImporter](https://github.com/xeqi/fu-parser/assets/16845165/a088ea2f-6dca-4276-8468-3923b3c33afb)
1. Go to the Game Settings menu and there will be a "FU Importer" heading with an "Import Fultimator" button.
2. Paste the contents of the json export file from Fultimator
3. Review any error information provided.
4. Click on "Import Data"


## Contributing

### The Future
Future additions will include:
* Better parsing of Bestiary skills/spells descriptions to pull out damage information
* Import Classes + Skills/Spells from PDF

### Code Overview

This module mainly consists of two Foundry `Application`s that convert data from an import string to a Foundry `Item` or `Actor` based on the template definitions of [Unofficial Fabula Ultima System](https://github.com/League-of-Fabulous-Developers/FoundryVTT-Fabula-Ultima).

For PDF parsing this module uses [PDF.js](https://mozilla.github.io/pdf.js/) to read the pdf and act like a lexer to create a `Token[]`.  This `Token[]` is read by parsers built using applicative parser combinators.  The resulting datastructure is used to import the information.

### Local Installation

1. Clone the repo to a local machine.
2. Run `npm install` to install the local dependencies
3. Run `npm run build` to create a `dist` folder containing packed js files
4. Install the contents of `dist` into a `modules/fu-parser` directory in your Foundry instance.
    - For local linux distribution run `ln -sr dist/ ~/.local/share/FoundryVTT/Data/modules/fu-parser`
    - For windows users run `mklink /D "C:\Users\<YourUsername>\AppData\Local\FoundryVTT\Data\modules\fu-parser" "C:\path\to\dist"`

### Testing

1. Place a copy of your Fabula Ultima pdf at `data/Fabula_Ultima_-_Core_Rulebook.pdf`.
2. `npm install` if not previously ran for an installation.
3. `npm run test`

To also test italian pdfs, copy them to a folder outside the repo, named after their book type (for example `FUCR.pdf`), then set `FU_IT_PDF_DIR` to that folder.  Never add pdfs to the repo: they contain copyrighted text and a personal watermark.

The tests are a combination of property based generated tests for individual parsers, and functional tests against the pdf to confirm each pages parses into a single result.
The four Italian PDFs and Fultimator import flows have also been checked in an isolated Foundry VTT 14 world using projectfu 5.0.0. Other system versions may behave differently.

### VS Code + Jest extension

This module builds using ESNext modules so the Jest extension needs to be told to enable the correct options in node.  To do so add to `.vscode/settings.json`:
```
"jest.nodeEnv": {
    "NODE_OPTIONS": "--experimental-vm-modules"
}
```
