import { render } from '../dist-ssr/entry-server.js';
import { createHash } from 'node:crypto';
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
await sharp("public/social.svg").png().toFile("public/social.png");
await sharp("public/social.svg").png().toFile("dist/social.png");
const paths = {
  "/": [
    "Tennis lessons in Bellingham, WA",
    "Private and small-group tennis lessons for kids, teens, and beginners in Bellingham, Washington with Hudson Daughters. Balls included and rackets available.",
  ],
  "/about": [
    "Meet Hudson Daughters",
    "Meet your Bellingham tennis coach: seven years of tennis experience and approachable instruction for young players.",
  ],
  "/lessons": [
    "Lessons & pricing",
    "Private tennis lessons from $40 per hour and small group coaching from $30 per player in Bellingham.",
  ],
  "/history": [
    "Competitive history",
    "Verified competitive records and four years of varsity tennis experience.",
  ],
  "/book": [
    "Book a tennis lesson",
    "Register interest or request personalized tennis coaching in Bellingham. Every lesson request is reviewed personally.",
  ],
  "/faq": [
    "Frequently asked questions",
    "Find answers about tennis equipment, group lessons, weather, and booking in Bellingham.",
  ],
  "/contact": [
    "Contact Hudson Tennis Coaching",
    "Get in touch about private tennis coaching, siblings learning together, and beginner lessons in Bellingham.",
  ],
  "/privacy": [
    "Privacy policy — draft",
    "Draft privacy policy for Hudson Tennis Coaching. Requires review before launch.",
  ],
  "/terms": [
    "Terms & conditions — draft",
    "Draft coaching terms requiring review before launch.",
  ],
  "/cancellation": [
    "Cancellation policy — draft",
    "Proposed cancellation and weather policies for Hudson Tennis Coaching.",
  ],
  "/waiver": [
    "Participant waiver — draft",
    "Participant consent and waiver outline for professional review before launch.",
  ],
  "/admin": ["Private dashboard", "Private business management dashboard."],
};
const envSite = await readFile(".env.production", "utf8")
  .then((t) => t.match(/^VITE_SITE_URL=(.+)$/m)?.[1]?.trim())
  .catch(() => "");
const site = (process.env.VITE_SITE_URL || envSite)?.replace(/\/$/, "");
const template = await readFile("dist/index.html", "utf8");
const structured=JSON.stringify({'@context':'https://schema.org','@type':'ProfessionalService',name:'Hudson Tennis Coaching',description:'Private and small-group tennis lessons for kids, teens, and beginners in Bellingham, Washington.',priceRange:'$20–$80',serviceType:['Private Tennis Lessons','Small Group Tennis Coaching','Youth & Teen Tennis Instruction'],areaServed:{'@type':'City',name:'Bellingham, Washington'},...(site?{url:site,image:`${site}/social.png`}:{})});
const cspHash=createHash('sha256').update(structured).digest('base64');
const headers=(await readFile('dist/_headers','utf8')).replace("script-src 'self'",`script-src 'self' 'sha256-${cspHash}'`);
await writeFile('dist/_headers',headers);
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const [path, [title, description]] of Object.entries(paths)) {
  let html = template
    .replace(
      /<title>.*?<\/title>/,
      `<title>${escape(title)} | Hudson Tennis Coaching</title>`,
    )
    .replace(
      /name="description" content="[^"]*"/,
      `name="description" content="${escape(description)}"`,
    )
    .replace(
      /property="og:title" content="[^"]*"/,
      `property="og:title" content="${escape(title)} | Hudson Tennis Coaching"`,
    )
    .replace(
      /property="og:description" content="[^"]*"/,
      `property="og:description" content="${escape(description)}"`,
    );
  if (path === "/admin")
    html = html.replace('content="index,follow"', 'content="noindex,nofollow"');
  if (site) {
    html = html
      .replace('content="/social.png"', `content="${escape(site)}/social.png"`)
      .replace(
        "</head>",
        `<link rel="canonical" href="${escape(site + path)}"/><meta property="og:url" content="${escape(site + path)}"/></head>`,
      );
  }
  if(path!=='/admin')html=html.replace('<div id="root"></div>',`<div id="root">${render(path)}</div>`).replace('</head>',`<script type="application/ld+json">${structured}</script></head>`);
  const folder = path === "/" ? "dist" : `dist${path}`;
  await mkdir(folder, { recursive: true });
  await writeFile(`${folder}/index.html`, html);
}
if (site) {
  await writeFile(
    "dist/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(
      paths,
    )
      .filter((p) => p !== "/admin")
      .map((p) => `<url><loc>${escape(site + p)}</loc></url>`)
      .join("")}</urlset>`,
  );
  await writeFile(
    "dist/robots.txt",
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n`,
  );
}
// No invented street address, hours, rating, or school affiliation.
await writeFile(
  "dist/business.json",
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: "Hudson Tennis Coaching",
    areaServed: { "@type": "City", name: "Bellingham, Washington" },
    ...(site ? { url: site } : {}),
  }),
);
console.log(
  site
    ? "Generated page metadata and sitemap."
    : "Generated page metadata. Set VITE_SITE_URL to generate canonical URLs and sitemap.",
);

