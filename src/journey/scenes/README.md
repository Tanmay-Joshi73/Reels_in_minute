# Homepage story frames

Frame numbers follow the original storyboard. The MacBook edit in Scene 03 covers the old Scene 05 workspace. Each numbered component owns its frame’s markup and copy. The first four frames have stylesheets beside their components. The remaining frames use Tailwind classes in their components.

| Frame | Component | Where to edit |
| --- | --- | --- |
| 01 · The Call | [Scene01Call.tsx](Scene01Call.tsx) | Booking app, phone, opening copy, and proof strip |
| 02 · The Arrival | [Scene02Arrival.tsx](Scene02Arrival.tsx) | Crowd image, Arrival copy, and the image landing in the editor |
| 03 · The Moment | [Scene03Moment.tsx](Scene03Moment.tsx) | RIM Studio panels, footage, captions, and editing timeline. The model and lighting are in [MomentLaptopChassis.tsx](MomentLaptopChassis.tsx). |
| 04 · The Handoff | [Scene04Handoff.tsx](Scene04Handoff.tsx) | Filmstrip shots in `STILLS`, their placement, and the sweep into Craft |
| 06 · The Transform | [Scene06Transform.tsx](Scene06Transform.tsx) | Raw and finished labels, effect chips, and export status. [Scene06FilmTransfer.tsx](Scene06FilmTransfer.tsx) fits the last filmstrip clip onto the projected phone screen. |
| 07 · The Drop | [Scene07Drop.tsx](Scene07Drop.tsx) | Phone-to-hand transition, finished reel, notification, and playback-matched pullback into the reel wall. The shared phone shell is in `public/models/rim-titanium-phone.glb`, with a matching front render for the DOM scenes. Replace `public/images/drop-hand.webp` with an approved event asset. |
| 08 · The Ripple | [Scene08Ripple.tsx](Scene08Ripple.tsx) | Reel wall, comment, stats, and the naturally scrolling partner strip. Update `rippleReels` and `rippleProof` in [siteContent.ts](../../content/siteContent.ts), including the verified measurement date. The eight sample clips are packed into `public/media/ripple/wall.{mp4,webm}` in list order, left to right across two rows. |
| 09 · Every Stage | [Scene09EveryStage.tsx](Scene09EveryStage.tsx) | Carousel layout. Card copy, videos, and links are in `stagePanels` in [siteContent.ts](../../content/siteContent.ts). |
| 10 · Your Turn | [Scene10Contact.tsx](Scene10Contact.tsx) | Contact section, enquiry form placement, and selected work. Contact details, services, and work entries are in [siteContent.ts](../../content/siteContent.ts). |

[Journey.tsx](../Journey.tsx) mounts the animated frames and connects the shared refs for the Arrival-to-Moment and Moment-to-Handoff transitions. [timeline.ts](../timeline.ts) defines chapter boundaries, navigation anchors, and shared scroll cues. [storyMotion.ts](../storyMotion.ts) owns GSAP reveals, pinning, and velocity effects. The shared footage, comparison, camera, and phone render through [CanvasStage.tsx](../stage/CanvasStage.tsx). The reduced-motion version is in [StaticJourney.tsx](../dom/StaticJourney.tsx).
