/**
 * REELS IN MINUTES — single editable content file.
 *
 * Every fact here comes from Reels-in-Minutes-Portfolio.pdf. Do not add
 * statistics, clients, testimonials or claims that the business cannot verify.
 */

export type WorkItem = {
  slug: string;
  tag: string;
  title: string;
  summary: string;
  /** Short facts shown on the card and the case page. Only verifiable figures. */
  facts?: { value: string; label: string }[];
  /** What the work covered, in plain language. */
  scope: string[];
  /** Optional real photo for the card / case page header. */
  image?: { src: string; alt: string; caption?: string };
};

export const site = {
  name: "Reels in Minutes",
  legalName: "Reels in Minutes, a Reddy Arts Media LLP brand",
  url: "https://reelsinminutes.com",
  tagline: "Your reel is live before you leave.",
  summary:
    "Pune’s first instant content service. We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes after the event ends.",
  location: "Pune, Maharashtra",
  launched: "August 2026",
  founders: ["Nakul Reddy", "Sameer Phalak"],
  crew: "10 to 15 members",
  crewRoles: "Shooters, editors and drone operators",
  parent: { name: "Reddy Arts Media LLP", since: "2003" },
  contact: {
    phonePrimary: "+91 81809 72669",
    phonePrimaryHref: "tel:+918180972669",
    phoneSecondary: "+91 97665 25043",
    phoneSecondaryHref: "tel:+919766525043",
    whatsappNumber: "918180972669",
    email: "contact@reelsinminutes.com",
    instagramHandle: "@reels_in_minutes",
    instagramUrl: "https://www.instagram.com/reels_in_minutes/",
    linkedinUrl: "https://www.linkedin.com/company/reels-in-minutes/",
    qrImage: "/images/qr/instagram-qr.png",
  },
} as const;

export const whatsappLink = (message: string) =>
  `https://wa.me/${site.contact.whatsappNumber}?text=${encodeURIComponent(message)}`;

export const nav = [
  { label: "Call", href: "/#call" },
  { label: "Arrive", href: "/#arrive" },
  { label: "Moment", href: "/#moment" },
  { label: "Craft", href: "/#craft" },
  { label: "Drop", href: "/#drop" },
  { label: "Proof", href: "/#proof" },
];

export const numbers = {
  heading: "Four months in.",
  items: [
    { value: "340+", label: "Reels produced" },
    { value: "19M+", label: "Reel views" },
    { value: "1M+", label: "Likes across the handle" },
    { value: "6,000+", label: "Organic Instagram followers" },
  ],
  note: "Every number is organic, with no paid promotion.",
  source: "Source: @reels_in_minutes Instagram, August to December 2026.",
};

export type Client =
  /** Logos are white artwork on transparency, drawn for the dark site. */
  | { name: string; logo: string; w: number; h: number; wordmark?: never }
  | { name: string; wordmark: [string, string]; logo?: never };

export const clients: Client[] = [
  { name: "Honda BigWing", logo: "/images/partner-honda-bigwing.png", w: 1001, h: 319 },
  { name: "Pune Metro", logo: "/images/partner-pune-metro.png", w: 400, h: 571 },
  { name: "Maharashtra Police", logo: "/images/partner-maharashtra-police.png", w: 531, h: 400 },
  { name: "TEDx", logo: "/images/partner-tedx.png", w: 585, h: 186 },
  { name: "D Y Patil Educational Complex", logo: "/images/partner-dypatil-complex.png", w: 388, h: 254 },
  { name: "DY Patil Dnyansagar Incubation", logo: "/images/partner-dypatil-incubation.png", w: 332, h: 332 },
  { name: "Ramaastra Aerospace & Defence", logo: "/images/partner-ramaastra.png", w: 667, h: 173 },
  { name: "Pravin Patil Productions", logo: "/images/partner-pravin-patil.png", w: 933, h: 665 },
  { name: "Iconic Events · BNK Group", logo: "/images/partner-iconic-events.png", w: 734, h: 288 },
  { name: "Dream Story Events", logo: "/images/partner-dream-story.png", w: 829, h: 639 },
  { name: "Sivru Fab Corner", logo: "/images/partner-sivru-fab.png", w: 437, h: 331 },
  { name: "Stanvee", logo: "/images/partner-stanvee.png", w: 1600, h: 1420 },
  { name: "India International Travel Mart", logo: "/images/partner-iitm-white.png", w: 800, h: 212 },
  { name: "The ADAS Show", logo: "/images/partner-adas-show-white.png", w: 197, h: 73 },
  { name: "Engi Expo", logo: "/images/partner-engi-expo-white.png", w: 800, h: 314 },
  { name: "Godwa Dairy Expo", logo: "/images/partner-godwa-white.png", w: 333, h: 379 },
  // No artwork for these two: rendered as a typeset wordmark, as in the B2B rate card.
  { name: "Bajaj Pune Marathon", wordmark: ["Bajaj Pune", "Marathon"] },
  { name: "India Running", wordmark: ["India", "Running"] },
];

export const work: WorkItem[] = [
  {
    slug: "sivru-fab-navratri-2026",
    tag: "Navratri 2026 · Festival",
    title: "Sivru Fab Corner, D Y Patil Ground, Akurdi",
    summary:
      "Media for one of Pune’s biggest Garba nights, all nine days: promotional reels before the event, lead generation for ticket sales, and full coverage every night, with reels out while the dancing was still going on.",
    facts: [
      { value: "9", label: "Days" },
      { value: "8,000+", label: "Crowd per night" },
      { value: "10+", label: "Crew on ground" },
      { value: "Live", label: "Same-night reels" },
    ],
    scope: [
      "Promotional reels ahead of the event",
      "Lead generation for ticket sales",
      "Full coverage on every night of Navratri",
      "Reels posted while the event was running",
    ],
  },
  {
    slug: "dy-patil-akurdi",
    tag: "Institution · Akurdi",
    title: "D Y Patil, Akurdi",
    summary:
      "Media and marketing for Indus Fiesta, the Alumni Meet and Convocation at D Y Patil International University, with 16 reels across four days in October 2026.",
    facts: [
      { value: "16", label: "Reels" },
      { value: "4", label: "Days" },
      { value: "3", label: "Events" },
    ],
    scope: ["Indus Fiesta", "Alumni Meet", "Convocation"],
    image: {
      src: "/images/team-stage-akurdi.jpg",
      alt: "The Reels in Minutes crew on stage at D Y Patil, Akurdi",
      caption: "On stage at D Y Patil, Akurdi",
    },
  },
  {
    slug: "jugnu-drone-show",
    tag: "Festival · Drone show",
    title: "Jugnu Drone Show",
    summary:
      "Overall media for the drone show at Dagdusheth Halwai Ganpati during the Ganeshotsav festival.",
    scope: ["Overall media for the drone show", "Dagdusheth Halwai Ganpati, Ganeshotsav"],
  },
  {
    slug: "five-events-nine-nights",
    tag: "Navratri · Across Pune",
    title: "Five events, nine nights",
    summary:
      "Four to five Garba events covered at the same time across Pune, every night of Navratri.",
    facts: [
      { value: "4–5", label: "Events at once" },
      { value: "9", label: "Nights" },
    ],
    scope: ["Simultaneous crews at separate venues", "Coverage every night of Navratri"],
  },
  {
    slug: "pune-metro",
    tag: "Civic · Ongoing",
    title: "Pune Metro",
    summary: "An ongoing partner for regular reels on Pune’s metro, its riders and its milestones.",
    scope: ["Regular reels on the metro", "Its riders", "Its milestones"],
  },
];

export const services = [
  { title: "Event reels", text: "Same-day highlights from fests, concerts, launches and celebrations." },
  { title: "Promotional reels", text: "Pre-event buzz, ticket pushes and lead generation campaigns." },
  { title: "Drone reels", text: "Aerial reveals of venues, crowds, plants and drone shows." },
  { title: "Corporate reels", text: "Launches, town halls, offsites, awards and leadership messages." },
  { title: "Industrial reels", text: "Plant walkthroughs, machine demos, safety days and inaugurations." },
  { title: "Documentary reels", text: "Short-form stories about people, process and purpose." },
  { title: "Wedding reels", text: "Ceremony reels delivered before the reception ends." },
  { title: "Daily reel desk", text: "A crew stationed at multi-day expos and festivals, posting every day." },
];

export const sectors = [
  { title: "Industry & MIDC", text: "Plant walkthroughs, demos and visitor days, shot to floor safety and access rules." },
  { title: "Corporates", text: "Launches, town halls and awards, cut for LinkedIn and Instagram the same day." },
  { title: "Expos & exhibitions", text: "Stall highlights, product demos and speaker clips, posted while the expo is open." },
  { title: "Events & festivals", text: "Concerts, Garba nights, Ganeshotsav and marathons, with multiple crews and drones." },
  { title: "Institutions", text: "Fests, convocations, alumni meets, admissions reels and incubation showcases." },
  { title: "Weddings", text: "Same-day reels from the ceremony, ready before the guests leave." },
  { title: "Government & NGOs", text: "Public events, awareness campaigns and civic milestones, handled with protocol." },
  { title: "Brands & startups", text: "Product launches, store openings, founder stories and campaign series." },
];

export const process = [
  { title: "Shoot on site", short: "Shoot", text: "Cinema cameras, gimbals and drones, run by a crew sized to the event." },
  { title: "Edit on site", short: "Edit", text: "Editors sit at the venue, cutting while the event runs." },
  { title: "Render in high quality", short: "Render", text: "Colour, sound, captions and branding, finished for vertical screens." },
  { title: "Post instantly", short: "Post", text: "Delivered to your team or posted straight to your handles." },
];

export const reasons = [
  { title: "Speed with quality", text: "Finished in minutes, at the quality of a full production house." },
  { title: "Volume at once", text: "Up to five events covered at the same time." },
  { title: "One crew", text: "Shooting, editing and posting by one accountable team." },
  { title: "23 years behind us", text: "Backed by Reddy Arts Media, in production since 2003." },
];

export const parentCompany = {
  heading: "Twenty-three years of film behind every reel.",
  story:
    "Reddy Arts Media LLP began in 2003 with a single camera. It now works across education, industry, and government and civic life. Its camera teams, drone units and post-production studio stand behind every Reels in Minutes job.",
  stats: [
    { value: "23", label: "Years in weddings across South India and Maharashtra" },
    { value: "06", label: "Years of corporate and industrial films" },
    { value: "05", label: "Years of institutional and campus work" },
    { value: "04", label: "Consecutive years with D Y Patil, Akurdi" },
  ],
  clients: [
    {
      group: "Education",
      names: [
        "National Insurance Academy",
        "FLAME University",
        "NICMAR University",
        "D Y Patil Educational Complex",
        "VIBGYOR Group of Schools",
      ],
    },
    {
      group: "Industry",
      names: ["Honda BigWing", "Hyundai Manufacturing Plant", "Canon Machineries", "Mungi Group"],
    },
    {
      group: "Government & civic",
      names: [
        "Government of Maharashtra",
        "Pune Mahametro",
        "Maharashtra Police",
        "Election Commission",
        "Collector Offices, Pune & Nanded",
      ],
    },
    { group: "Concerts", names: ["Honey Singh", "Mithoon", "Euphoria"] },
  ],
  leadership: [
    { name: "Raj Reddy", role: "Founder, Reddy Arts Media" },
    { name: "Nikhil Reddy", role: "Co-founder, Reddy Arts Media" },
    { name: "Nakul Reddy", role: "Co-founder, both studios" },
  ],
};

/** Options for the enquiry form. */
export const enquiryTypes = [...services.map((s) => s.title), "Something else"];

/** Scene 09 ("Every stage") 6 horizontal panels. */
export const stagePanels = [
  {
    id: "household",
    sector: "01 · Household",
    headline: "Your ceremony reel, before the reception ends.",
    clients: "Sangeet · Varmala · Family Celebrations",
    deliveredIn: "15 min",
    video: "/media/stage/household.mp4",
    poster: "/media/stage/household.webp",
    href: "/#contact",
  },
  {
    id: "expo",
    sector: "02 · Expo",
    headline: "On the feed while the doors are still open.",
    clients: "Godwa · IITM · ADAS · Engi Expo",
    deliveredIn: "11 min",
    video: "/media/stage/expo.mp4",
    poster: "/media/stage/expo.webp",
    href: "/#contact",
  },
  {
    id: "corporate",
    sector: "03 · Corporate",
    headline: "Launches and plant days, on LinkedIn the same day.",
    clients: "Honda BigWing · Ramaastra",
    deliveredIn: "13 min",
    video: "/media/stage/corporate.mp4",
    poster: "/media/stage/corporate.webp",
    href: "/#contact",
  },
  {
    id: "festival",
    sector: "04 · Concert",
    headline: "Main stage to main feed, before the encore.",
    clients: "Flames University · College concerts · Live gigs",
    deliveredIn: "14 min",
    video: "/media/stage/festival.mp4",
    poster: "/media/stage/festival.webp",
    href: "/case-studies/sivru-fab-navratri-2026",
  },
  {
    id: "retail",
    sector: "05 · Retail",
    headline: "Store launches, on the feed before the ribbon is cut.",
    clients: "Style Union · Store openings · Brand launches",
    deliveredIn: "12 min",
    video: "/media/stage/retail.mp4",
    poster: "/media/stage/retail.webp",
    href: "/#contact",
  },
  {
    id: "b2b",
    sector: "06 · B2B",
    headline: "Industrial, plant and partner stories, same day.",
    clients: "MIDC · Manufacturers · Pune Metro",
    deliveredIn: "10 min",
    video: "/media/stage/b2b.mp4",
    poster: "/media/stage/b2b.webp",
    href: "/case-studies/pune-metro",
  },
] as const;

/** Scene 08 ("The ripple") reel wall items using real RIM videos/posters. */
export const rippleReels = [
  { title: "Garba Night · Akurdi", views: "2.4M", video: "/videos/garba-night.mp4", poster: "/images/reels/garba-night-poster.jpg" },
  { title: "D Y Patil Fiesta", views: "1.8M", video: "/videos/college-fest.mp4", poster: "/images/reels/college-fest-poster.jpg" },
  { title: "Dagdusheth Drone", views: "3.1M", video: "/videos/drone-dagdusheth.mp4", poster: "/images/reels/drone-dagdusheth-poster.jpg" },
  { title: "Pune Metro Launch", views: "940K", video: "/videos/pune-metro.mp4", poster: "/images/reels/pune-metro-poster.jpg" },
  { title: "Honda BigWing", views: "1.2M", video: "/videos/corporate-launch.mp4", poster: "/images/reels/corporate-launch-poster.jpg" },
  { title: "MIDC Plant Day", views: "680K", video: "/videos/industrial-plant.mp4", poster: "/images/reels/industrial-plant-poster.jpg" },
  { title: "Royal Varmala", views: "1.5M", video: "/videos/wedding-ceremony.mp4", poster: "/images/reels/wedding-ceremony-poster.jpg" },
  { title: "Hero Crowd Drop", views: "2.1M", video: "/videos/hero-reel.mp4", poster: "/images/reels/hero-reel-poster.jpg" },
] as const;

/** Editorial proof values. Populate measuredOn with the verified CMS snapshot date. */
export const rippleProof = {
  stats: numbers.items,
  partners: clients,
  measuredOn: null as string | null,
  note: "Content posted during the event gets shared by everyone in the room. Four months in, that added up to 19M+ views, all organic.",
  partnerLabel: "Trusted by manufacturers, institutions, public bodies, expos and event houses across Pune.",
};
