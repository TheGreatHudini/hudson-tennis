import { render, pageMetadata, canonicalPath } from '../dist-ssr/entry-server.js';
import { createHash } from 'node:crypto';
import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
await sharp("public/social.svg").png().toFile("public/social.png");
await sharp("public/social.svg").png().toFile("dist/social.png");
const envSite = await readFile(".env.production", "utf8")
  .then((t) => t.match(/^VITE_SITE_URL=(.+)$/m)?.[1]?.trim())
  .catch(() => "");
const site = (process.env.VITE_SITE_URL || envSite)?.replace(/\/$/, "");
const template = await readFile("dist/index.html", "utf8");
const structured=JSON.stringify({'@context':'https://schema.org','@type':'ProfessionalService',name:'Hudson Tennis Coaching',description:'Private lessons, group coaching, and one-on-one hitting sessions for kids, teens, and beginners in Bellingham, Washington.',serviceType:['Private Tennis Lessons','Small Group Tennis Coaching','Play with a Coach'],areaServed:{'@type':'City',name:'Bellingham, Washington'},...(site?{url:site,image:`${site}/social.png`}:{})});
const cspHash=createHash('sha256').update(structured).digest('base64');
const headers=(await readFile('dist/_headers','utf8')).replace("script-src 'self'",`script-src 'self' 'sha256-${cspHash}'`);
await writeFile('dist/_headers',headers);
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const [path, [title, description]] of Object.entries(pageMetadata)) {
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
        `<link rel="canonical" href="${escape(site + canonicalPath(path))}"/><meta property="og:url" content="${escape(site + canonicalPath(path))}"/></head>`,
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
      pageMetadata,
    )
      .filter((p) => p !== "/admin")
      .map((p) => `<url><loc>${escape(site + canonicalPath(p))}</loc></url>`)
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

