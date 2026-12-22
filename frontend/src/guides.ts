import { policies } from "./Policies";
export const guides = [
  {
    slug: "online-video-splitter",
    title: "Online video splitter",
    label: "Plan a split",
    description:
      "Calculate the number of clips in a long video, compare cut points and choose a length before uploading your MP4, MOV or MKV.",
    intro:
      "How long should each part be? Try a few timings on a 12-minute lesson before you upload your own video.",
    example: "Recorded lesson",
    length: 720,
    seconds: 180,
    heading: "Choose a cut that fits the lesson",
    tips: [
      [
        "Start with the chapter length",
        "For a 12-minute lesson with four exercises, try 180 seconds. The cuts land at 3, 6 and 9 minutes. Changing to 120 seconds makes six parts.",
      ],
      [
        "Check the transitions",
        "In the editor, click each segment on the timeline to hear where it starts. Slicrr cuts at fixed intervals, so it can split a sentence. Adjust the duration before exporting if a boundary lands mid-explanation.",
      ],
      [
        "Review the last part",
        "A recording that runs 31 seconds past 12 minutes produces an extra 31-second clip with either setting. Download it separately if it contains the recap.",
      ],
    ],
  },
  {
    slug: "mp4-video-splitter",
    title: "MP4 video splitter",
    label: "Split an MP4",
    description:
      "Split MP4 files into shorter MP4 clips. Learn when Slicrr keeps the original resolution, how encoding works and how to save a ZIP.",
    intro:
      "Divide a screen recording into MP4 files you can play individually. Try the timings on a five-minute demo with a short outro.",
    example: "Screen recording",
    length: 320,
    seconds: 150,
    heading: "Keep your screen recording readable",
    tips: [
      [
        "Check the recording first",
        "MP4 is a container. Two MP4 files can use different video codecs, so a file that plays on your computer may lack a browser preview. H.264 video with AAC audio is a good choice for broad playback support.",
      ],
      [
        "Know when quality changes",
        "When a compatible MP4 fits in a single clip, Slicrr can copy its streams at the original resolution. For precise cuts, it re-encodes with H.264 and fits the picture within 1920 × 1080, or 1080 × 1920 for portrait footage.",
      ],
      [
        "Inspect small text",
        "Preview a clip with menus or subtitles before downloading the set. Shorter clips reduce playback time per file, but the resulting file size also depends on movement and detail.",
      ],
    ],
  },
  {
    slug: "whatsapp-status-video-splitter",
    title: "WhatsApp Status video splitter",
    label: "WhatsApp Status",
    description:
      "Prepare a sequence of MP4 clips for WhatsApp Status. Plan the last clip, preview each transition and download the parts in order.",
    intro:
      "Turn a birthday video or travel update into a sequence you can share from your phone. Compare two ways to split the same recording.",
    example: "Travel update",
    length: 155,
    seconds: 60,
    heading: "Avoid a tiny final Status update",
    tips: [
      [
        "Check your Status composer",
        "Check which durations your version of WhatsApp accepts. Slicrr supports 30 to 300 seconds per full clip. If your app requires shorter parts, use its trimming tool.",
      ],
      [
        "Balance the last clip",
        "For a 2 minute 35 second video, a 60-second split leaves 35 seconds at the end. If your composer accepts 52 seconds, try that instead. The three clips will run for 52, 52 and 51 seconds.",
      ],
      [
        "Post in sequence",
        "Download individual MP4s to your phone. Preview the end of one part and the beginning of the next, then add them to Status in clip order. Slicrr never posts to your account.",
      ],
    ],
  },
  {
    slug: "instagram-reels-video-splitter",
    title: "Instagram Reels video splitter",
    label: "Instagram Reels",
    description:
      "Plan several Reels from one portrait recording. Compare clip lengths, check framing and preview each MP4 before posting on Instagram.",
    intro:
      "Break a vertical tutorial into a series. Use the planner to see where each new Reel would start, then preview the actual cuts in the editor.",
    example: "Portrait tutorial",
    length: 270,
    seconds: 90,
    heading: "Give each Reel a clear starting point",
    tips: [
      [
        "Plan the series",
        "A 4 minute 30 second tutorial makes three 90-second parts. With a 60-second setting, the last 30 seconds become a separate clip. Pick a length supported by your Instagram account.",
      ],
      [
        "Check the framing",
        "Start with portrait footage if you want a vertical Reel. Slicrr keeps the picture’s proportions. It won’t turn a landscape recording into a vertical crop or reposition captions.",
      ],
      [
        "Watch each opening",
        "Play the first few seconds of each part on its own. If a new clip starts in the middle of a step, change the interval or trim it in Instagram. Add a part number and cover before you publish.",
      ],
    ],
  },
  {
    slug: "30-second-video-splitter",
    title: "30-second video splitter",
    label: "30-second clips",
    description:
      "Plan 30-second video clips, check the remainder and compare cut points before exporting MP4 files.",
    intro:
      "Try a two-minute recording with a five-second ending. See how a small change in the interval affects the last clip.",
    example: "Dance rehearsal",
    length: 125,
    seconds: 30,
    heading: "Keep the last beat",
    tips: [
      [
        "Count the cuts",
        "At 30 seconds, the first four clips cover exactly two minutes. Slicrr saves the five-second ending as a fifth file.",
      ],
      [
        "Balance the timing",
        "If you can go over 30 seconds, try 32. The cuts move to 0:32, 1:04 and 1:36, leaving 29 seconds for the fourth part.",
      ],
      [
        "Check the rhythm",
        "Preview the first transition with audio. If a beat lands on the cut, try shifting the interval by a second and check the later cuts too.",
      ],
    ],
  },
  {
    slug: "mov-video-splitter",
    title: "MOV video splitter",
    label: "Split a MOV",
    description:
      "Turn a MOV recording into MP4 clips. Check file size, preview compatibility and portrait orientation before sharing.",
    intro:
      "Split a phone recording into three parts and check how each MP4 plays on another device.",
    example: "Phone recording",
    length: 185,
    seconds: 62,
    heading: "From a camera roll to playable clips",
    tips: [
      [
        "Check the file size",
        "High-resolution phone footage can exceed the 500 MB public upload limit even for a short recording. Export a smaller copy first if needed.",
      ],
      [
        "Plan three parts",
        "A 3 minute 5 second MOV split at 62 seconds produces two 62-second clips and a 61-second ending. At 60 seconds you would get an extra five-second file.",
      ],
      [
        "Verify playback",
        "Some MOV files contain HEVC video that your browser may struggle to preview. Check the exported MP4 for orientation, colour and sound before sharing.",
      ],
    ],
  },
  {
    slug: "youtube-shorts-video-splitter",
    title: "Video splitter for YouTube Shorts",
    label: "YouTube Shorts",
    description:
      "Plan a sequence of YouTube Shorts from one tutorial, preview the openings and download separate MP4 clips.",
    intro:
      "Turn a three-minute recipe into a short series with one step per video.",
    example: "Recipe walkthrough",
    length: 180,
    seconds: 60,
    heading: "Make each step work on its own",
    tips: [
      [
        "Mark the steps",
        "Preview the recording at 1:00 and 2:00. If preparation, cooking and plating start there, a 60-second interval gives each stage its own clip.",
      ],
      [
        "Check the frame",
        "Start with vertical footage for a portrait result. Slicrr preserves the aspect ratio. Leave room around text for the playback controls.",
      ],
      [
        "Review before publishing",
        "Watch each part from the beginning. Add context or captions in your publishing tool if a step starts mid-sentence. Download the MP4s and upload them yourself.",
      ],
    ],
  },
];
export const faq = [
  [
    "How long can each clip be?",
    "Choose any whole number from 30 to 300 seconds. A video shorter than the selected duration produces one clip.",
  ],
  [
    "What happens to the leftover seconds?",
    "Slicrr keeps the end of the video. For example, a 2 minute 8 second recording split every 60 seconds gives you two one-minute clips and an eight-second finale.",
  ],
  [
    "Can I split a video without signing in?",
    "Yes. You can upload and download as a guest. Guest projects are tied to this browser’s cookie, so save your clips before clearing site data.",
  ],
  [
    "Which files can I upload?",
    "The public studio accepts MP4, MOV and MKV files up to 500 MB and one hour long. Your browser may not preview every codec.",
  ],
  [
    "Where does processing happen?",
    "Slicrr uploads the video to a server and stores the source and clips in cloud storage. The first upload after a quiet period can take longer while the server starts.",
  ],
  [
    "How do I download only some clips?",
    "After splitting, select the clips you want and use the download button for your selection. You can also download a single MP4 from its clip card.",
  ],
];
export const home = {
  title: "Free Online Video Splitter for MP4, MOV & MKV",
  description:
    "Split a video into clips of 30 to 300 seconds. Preview the cut points, keep the final seconds and download individual MP4 files or a ZIP.",
};

export function pageInfo(path: string, origin: string) {
  const guide = [...guides, ...policies].find((g) => path === "/" + g.slug);
  if (!guide && path !== "/") return;
  const page = guide ?? home;
  const url = origin + path;
  const app = {
    "@type": "WebApplication",
    name: "Slicrr",
    url: origin + "/",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  };
  const schema = {
    "@context": "https://schema.org",
    "@graph": guide
      ? [
          {
            "@type": "WebPage",
            url,
            name: guide.title,
            description: guide.description,
            about: app,
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: ["Slicrr", guide.title].map((name, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name,
              item: i ? url : origin + "/",
            })),
          },
        ]
      : [app, { "@type": "WebSite", name: "Slicrr", url }],
  };
  return {
    url,
    title: page.title + " | Slicrr",
    description: page.description,
    schema,
  };
}
