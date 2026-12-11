// Sample footage and editorial view counts. Replace these together with verified RIM reel records.
export const proofReels = [
  { title: "Finished festival reel", poster: "/media/edited.webp", video: "/media/edited-720.mp4", views: 2_100_000 },
  { title: "Crowd wide", poster: "/media/filmstrip/crowd.webp", video: "/media/raw-720.mp4", views: 2_400_000 },
  { title: "Crowd reaction", poster: "/media/filmstrip/reaction.webp", video: "/media/edited-720.mp4", start: 5, views: 1_800_000 },
  { title: "Stage lights", poster: "/media/filmstrip/stage.webp", video: "/media/raw-720.mp4", start: 3, views: 3_100_000 },
  { title: "Light tunnel", poster: "/media/filmstrip/lights.webp", video: "/media/filmstrip/lights-transfer.mp4", views: 940_000 },
  { title: "Event wide", poster: "/media/journey.webp", video: "/media/journey.mp4", views: 1_200_000 },
  { title: "Festival crowd", poster: "/media/raw.webp", video: "/media/raw-720.mp4", start: 6, views: 680_000 },
  { title: "Event highlights", poster: "/media/journey-mobile.webp", video: "/media/journey-mobile.mp4", start: 3, views: 1_500_000 },
] as const satisfies readonly {
  title: string;
  poster: string;
  video: string;
  start?: number;
  views: number;
}[];

export const proofTestimonials: readonly {
  quote: string;
  translation: string;
  author: string;
  event: string;
  reelIndex: number;
}[] = [
  {
    quote: "yaar ghar toh jaane do, itne mein hi reel gir bhi ja rahi hai",
    translation: "Let us get home first, the reel’s already dropping!",
    author: "",
    event: "D Y Patil fest",
    reelIndex: 0,
  },
];

export const proofViewTotal = proofReels.reduce((total, reel) => total + reel.views, 0);
export const formatReelViews = (views: number) => views >= 1_000_000
  ? `${(views / 1_000_000).toFixed(1)}M`
  : `${Math.round(views / 1000)}K`;
