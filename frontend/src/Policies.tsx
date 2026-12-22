export const policies = [
  {
    slug: "privacy",
    title: "Privacy policy",
    description:
      "How Slicrr handles uploads, project storage, account details, optional analytics and deletion.",
    sections: [
      [
        "What we collect",
        "We use your uploaded video, file name, duration, dimensions, split settings, thumbnails and clips to run the editor. Signing in also stores account details such as your name and email. If you choose Google sign-in, Google supplies basic profile information.",
      ],
      [
        "Where data goes",
        "Cloudflare delivers the site and routes API requests. Render processes videos, Cloudinary stores media, and Neon stores account and project records. Hosting providers may log technical details such as IP addresses, browser information and request times for security and troubleshooting.",
      ],
      [
        "Cookies and browser storage",
        "Session cookies associate projects with this browser or your account. Clearing cookies can remove your access to guest projects without deleting the files. We also store preferences such as your theme and analytics choice in this browser.",
      ],
      [
        "When projects expire",
        "New guest projects expire after 24 hours. New account projects expire after seven days. Importing a guest project into an account extends its lifetime to seven days from the original upload. Older projects marked “No automatic expiry” stay until deleted.",
      ],
      [
        "Deleting your files",
        "Use Delete in My projects or the editor. Finish or cancel any active split first. Deletion or expiry hides the project and queues removal of the source, clips, thumbnails and project record. Cleanup can take longer during processing or outages. Backups and logs may persist under provider retention policies. Project deletion leaves your account intact.",
      ],
      [
        "Optional Google Analytics",
        "If enabled and you accept, Google Analytics uses cookies and receives information about public page views, your browser and device. We exclude editor and account pages from tracking. You can change your choice in Analytics settings when available. Withdrawing consent stops future analytics in this browser.",
      ],
    ],
  },
  {
    slug: "terms",
    title: "Terms of service",
    description:
      "Your rights and responsibilities when uploading videos, splitting clips and downloading files from Slicrr.",
    sections: [
      [
        "Using the studio",
        "Slicrr is a video splitting service in beta. By using it you agree to these terms and acknowledge the privacy policy. Keep account credentials and access to your guest browser secure.",
      ],
      [
        "Your content",
        "You keep your rights to your videos. Give us permission to store, process and deliver them for the operation of the service. Upload only material you have the right to use, with any required permissions from people shown.",
      ],
      [
        "Acceptable use",
        "Do not upload unlawful or infringing content, access other people’s projects, bypass limits or disrupt the service. We may restrict access or remove material to address abuse or legal obligations.",
      ],
      [
        "Save a copy",
        "Keep your originals and download exports before expiry. New guest projects last 24 hours and account projects seven days from upload. Deleting a project is permanent. See the privacy policy for details about cleanup and older projects.",
      ],
      [
        "Availability and results",
        "Limits, features and availability can change. Processing may fail or change image and audio quality. Check each export before relying on it. These terms do not limit rights you have under applicable law.",
      ],
    ],
  },
];
declare const SLICRR_CONTACT: string;
export function Policy({ page }: { page: (typeof policies)[number] }) {
  const contact = typeof SLICRR_CONTACT === "string" ? SLICRR_CONTACT : "";
  return (
    <article className="card policy">
      <h1 className="pagetitle">{page.title}</h1>
      {page.sections.map(([name, body]) => (
        <section key={name}>
          <h2>{name}</h2>
          <p>{body}</p>
        </section>
      ))}
      {contact && (
        <section>
          <h2>Contact</h2>
          <a href={"mailto:" + contact}>{contact}</a>
        </section>
      )}
    </article>
  );
}
