# Brand and design

**Positioning.** The place for a burger you need two hands for. Confident, funny, generous. Pizza and chicken are for the friends you brought.

**Lines.** Big burgers. Bigger cravings. / Rule the craving.

## Kong

An original gorilla: heavy brow, wide jaw, small ears, crown slightly crooked. He is the O in KONG!, and he stands alone on small things such as the app icon, stickers and cups. He has four moods, and the site uses them to mean something: grin (default), wink (something was added), hungry (empty cart), asleep (closed, nothing to do).

`studio/mark.mjs` draws him and the wordmark and writes every file in `public/brand`. The full sheet, with downloads, is at `/brand/`.

## Color

| | | Use |
| --- | --- | --- |
| King Black | `#171717` | The base |
| Fire Red | `#E23B27` | Appetite and action |
| Golden Yellow | `#FFC629` | Cheese, crown, highlight |
| Warm Cream | `#FFF2D9` | Text on black; paper |
| Clean White | `#FFFFFF` | Sparingly |
| Deep Charcoal | `#292929` | What sits on black |

Each kingdom flies one flag: burgers yellow, pizza and feasts red, chicken and desserts cream, sides and drinks black. Its band, its page and its dish pages all use it.

**Contrast.** Small cream text on Fire Red fails accessibility rules. On large red areas, text is a headline or large, bold and white. Buttons and small red labels use `#CF3320`, one shade darker, which passes.

## Type

Archivo, one variable font. Its width is the voice: **narrow to talk, wide to roar**. The headline and footer line broaden as they arrive, and buttons and dish names broaden when touched.

## Photos

Food is cut out and stands on flat color, breaking out of its card. When you shoot your own: one light from the upper left, camera at burger height, plain background, whole dish in frame, no props. Uploads through administration work without a cutout and fill the top of the card.

`studio/photos.mjs` made the current cutouts; `src/content/credits.json` lists each source and licence. `studio/packaging.py` renders the bag, box and cup in Blender.

## Motion

Short and physical: the crown lands, type broadens, food lifts. Nothing waits for an animation to be readable, and people who ask their device for less motion get none.
