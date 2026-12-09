# LICENSES — external assets

Every external asset used by the site. All media is stored locally in `/public/media/`; nothing is loaded from a third-party host at runtime. Rebuild with `scripts/build-assets.sh`.

| Local files | Title | Creator | Original URL | Licence | Downloaded |
| --- | --- | --- | --- | --- | --- |
| All of `public/media/`: `raw-*`, `edited-*`, `journey*` and every poster | Festival d'été de Québec | Wilfredo Rodríguez (Wilfredor) | https://commons.wikimedia.org/wiki/File:Festival_d%27%C3%A9t%C3%A9_de_Qu%C3%A9bec.webm | CC BY 3.0, https://creativecommons.org/licenses/by/3.0/ | 2026-12-09 |

## Notes on use

- **Attribution (required by CC BY 3.0).** The site shows a visible credit next to the sample edit: "Footage: "Festival d'été de Québec" by Wilfredo Rodríguez, CC BY 3.0, edited". It links to the source and the licence. Keep it if the media is reused anywhere else.
- **What we changed.** We used two shots from the source montage, a crowd shot (230.9–234.5 s) and a light-ring tunnel (241–252 s). Each was cropped to 9:16, the crowd shot slowed to 8 s, and the audio removed. `edited-*` is our own sample edit: cuts, punch-ins, colour grade, burned-in captions "FESTIVAL NIGHT / HANDS IN THE AIR / WHAT A NIGHT" and a "SAMPLE EDIT" tag. The captions describe what is on screen and claim nothing about the event or its organisers. The crowd crop leaves out the sponsor banner above the stage.
- **No audio.** The source's soundtrack ("Fairytells-demo" by Fairytells) is not used.
- **Not client work.** On the site this footage is always labelled as a demonstration ("Sample edit"). It is never presented as Reels in Minutes client work, and it implies no link with the festival.
- **Likeness.** CC BY covers copyright only, not the personality or publicity rights of people shown. The shots chosen show a crowd from behind and a person walking away from camera; no face is the subject. **Before launch, the business should either confirm it is comfortable with this or replace the footage with its own, from a consenting client** (swap the source in `.media-src/` and rerun the script).
- **Replaced footage.** An earlier version used two CC0 dance clips ("The Bakweri Mola dance", "Beautiful Yoruba dancers"). They were dropped because they looked poor on the site.
- **Rejected sources.** Pexels and Pixabay could not be used: their sites block scripted downloads (HTTP 403) and their APIs need keys. Wikimedia Commons candidates were also rejected: the Hofer Volksfest fireworks were too dark, the Supertree light show too soft, and a Navratri garba clip was a busy wide shot that includes minors.

## Fonts and libraries

- Inter Tight and JetBrains Mono: SIL Open Font License 1.1, self-hosted by `next/font` at build time.
- Noto Sans Black (used only to burn captions into `edited-*`): SIL Open Font License 1.1, system font.
- npm packages (three, @react-three/fiber, @react-three/drei, lenis, gsap): MIT, except GSAP, which is under the GSAP Standard "No Charge" licence (free for commercial use since 3.13).
