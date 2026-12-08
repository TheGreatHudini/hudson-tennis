import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { ArrowUpRight, ArrowRight, Menu, X, Check } from "lucide-react";
import { business as b, money } from "./content";
import { api } from "./lib";
import type { Row } from "./lib";
import { Booking, Interest, Review } from "./Booking";
const Admin = lazy(() => import("./Admin").then((m) => ({ default: m.Admin })));
import "./App.css";
import "./redesign.css";
const nav = [
  ["/about", "Your coach"],
  ["/lessons", "Lessons & pricing"],
  ["/history", "The record"],
  ["/faq", "FAQ"],
];
export function Button({
  to = "/book",
  children = "Book a Lesson",
  secondary = false,
}: {
  to?: string;
  children?: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={`button ${secondary ? "secondary" : ""}`} to={to}>
      {children}
      <ArrowUpRight size={18} />
    </Link>
  );
}
function TennisArtwork({ portrait = false }: { portrait?: boolean }) {
  const src = portrait ? b.portrait : b.actionPhoto;
  if (src) {
    return (
      <img
        className="editorial-photo"
        src={src}
        alt={
          portrait
            ? "Hudson Daughters, tennis coach"
            : "Hudson Daughters coaching on court in Bellingham"
        }
        loading="lazy"
      />
    );
  }
  const strings = portrait ? "strings-about" : "strings-home";
  const ball = portrait ? "ball-about" : "ball-home";
  return (
    <div
      className="tennis-art"
      role="img"
      aria-label="Tennis racket and ball on an illustrated blue court"
    >
      <div className="art-topline">
        <span>HUDSON / ON COURT</span>
        <span>BELLINGHAM, WA</span>
      </div>
      <svg viewBox="0 0 600 630" aria-hidden="true">
        <defs>
          <pattern
            id={strings}
            width="13"
            height="13"
            patternUnits="userSpaceOnUse"
          >
            <path d="M13 0H0V13" fill="none" stroke="#c6d6e8" strokeWidth="1" />
          </pattern>
          <radialGradient id={ball} cx="30%" cy="25%">
            <stop stopColor="#eeff92" />
            <stop offset="1" stopColor="#b9df32" />
          </radialGradient>
        </defs>
        <path d="M-80 145L530 -40L780 670L100 850Z" fill="#244d85" />
        <g
          fill="none"
          stroke="#b4c7e1"
          strokeWidth="2"
          opacity=".5"
          transform="rotate(-17 300 300)"
        >
          <path d="M30 -80H540V720H30Z M90 -80V720 M480 -80V720 M30 315H540 M90 110H480V520H90Z M285 110V520" />
        </g>
        <ellipse
          cx="320"
          cy="465"
          rx="160"
          ry="38"
          fill="#0a193b"
          opacity=".28"
          transform="rotate(-28 320 465)"
        />
        <g transform="rotate(31 300 295)">
          <path
            d="M236 307L285 426H305L354 307 M286 426V514H304V426"
            fill="none"
            stroke="#101e32"
            strokeWidth="14"
            strokeLinejoin="round"
          />
          <ellipse
            cx="295"
            cy="210"
            rx="115"
            ry="150"
            fill="#172e4f"
            stroke="#d8ed6a"
            strokeWidth="12"
          />
          <ellipse
            cx="295"
            cy="210"
            rx="103"
            ry="137"
            fill={`url(#${strings})`}
            stroke="#eff5c5"
            strokeWidth="3"
          />
          <path d="M283 437H307V535Q295 544 283 535Z" fill="#eff0e8" />
          <path
            d="M283 450L307 442M283 468L307 460M283 486L307 478M283 504L307 496M283 522L307 514"
            stroke="#a0a99e"
            strokeWidth="2"
          />
        </g>
        <ellipse
          cx="449"
          cy="478"
          rx="56"
          ry="19"
          fill="#09182f"
          opacity=".4"
        />
        <circle cx="429" cy="430" r="51" fill={`url(#${ball})`} />
        <path
          d="M395 392Q441 425 399 470M457 388Q420 428 467 463"
          fill="none"
          stroke="#f9ffe1"
          strokeWidth="4"
        />
      </svg>
      <div className="art-bottomline">
        <span>
          LESS SCROLL.
          <br />
          <strong>MORE COURT.</strong>
        </span>
        <span className="art-seal">
          PLAY
          <br />
          YOUR WAY ↗
        </span>
      </div>
    </div>
  );
}
function FAQ({ short = false }: { short?: boolean }) {
  return (
    <div className="faq-list">
      {b.faqs.slice(0, short ? 4 : undefined).map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <span>+</span>
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
function Prices({ catalog }: { catalog: Row }) {
  const pricing: Row[] = catalog.pricing || [
    { id: "p", lesson_type: "private", duration: 60, cents: 4000 },
    { id: "g", lesson_type: "group", duration: 60, cents: 3000 },
  ];
  return (
    <div className="price-grid">
      {["private", "group"].map((type, i) => (
        <article className={`price-panel ${i ? "dark" : ""}`} key={type}>
          <span className="eyebrow">
            0{i + 1} / {i ? "BETTER TOGETHER" : "ALL ABOUT YOUR GAME"}
          </span>
          <h3>{i ? "Small group" : "Private coaching"}</h3>
          <p>
            {i
              ? "Bring a sibling. Bring a friend. Build your game together."
              : "One player. Your goals. A lesson that meets you where you are."}
          </p>
          {pricing
            .filter(
              (p) =>
                p.lesson_type === type &&
                p.duration ===
                  (pricing.some(
                    (item) => item.lesson_type === type && item.duration === 60,
                  )
                    ? 60
                    : pricing.find((item) => item.lesson_type === type)
                        ?.duration),
            )
            .map((p) => (
              <div className="price" key={p.id}>
                <strong>{money(p.cents)}</strong>
                <span>
                  / {p.duration} min{i ? " / player" : ""}
                </span>
              </div>
            ))}
          <div className="other-durations">
            {pricing
              .filter(
                (p) =>
                  p.lesson_type === type &&
                  p.duration !==
                    (pricing.some(
                      (item) =>
                        item.lesson_type === type && item.duration === 60,
                    )
                      ? 60
                      : pricing.find((item) => item.lesson_type === type)
                          ?.duration),
              )
              .map((p) => (
                <div key={p.id}>
                  <span>{p.duration} min</span>
                  <strong>{money(p.cents)}</strong>
                </div>
              ))}
          </div>
          <ul>
            <li>
              <Check size={16} />
              {i
                ? "2–4 players per group"
                : "Personalized, one-to-one instruction"}
            </li>
            <li>
              <Check size={16} />
              Tennis balls always included
            </li>
            <li>
              <Check size={16} />
              {i
                ? "Rackets on request, subject to availability"
                : "Complimentary racket available"}
            </li>
          </ul>
          <Button>{i ? "Learn together" : "Find your game"}</Button>
        </article>
      ))}
    </div>
  );
}
function CTA() {
  return (
    <section className="cta">
      <div className="wrap">
        <span className="eyebrow">YOUR NEXT CHAPTER STARTS ON COURT</span>
        <h2>
          Let’s make it
          <br />
          <em>a good game.</em>
        </h2>
        <Button />
        <span className="cta-note">
          Young players. Big possibilities. Bellingham, WA.
        </span>
      </div>
    </section>
  );
}
function Home({ catalog }: { catalog: Row }) {
  return (
    <main>
      <section className="hero wrap">
        <div className="hero-copy">
          <span className="eyebrow">
            <i /> BELLINGHAM TENNIS COACHING
          </span>
          <h1>
            More confidence.
            <br />
            <em>More game.</em>
          </h1>
          <p>
            Tennis coaching for kids, teens, and beginners in Bellingham. Build
            real fundamentals, court confidence, and a love for the game—at a
            pace that fits your family.
          </p>
          <div className="actions">
            <Button />
            <Link className="text-link" to="/lessons">
              Explore lessons <ArrowRight size={17} />
            </Link>
          </div>
          <div className="hero-foot">
            <span>Build confidence.</span>
            <span>Develop technique.</span>
            <span>Enjoy the game.</span>
          </div>
        </div>
        <TennisArtwork />
      </section>
      <div className="trust-strip">
        <div className="wrap">
          {b.highlights.map((t) => (
            <span key={t}>
              <span className="star">✳</span>
              {t}
            </span>
          ))}
        </div>
      </div>
      <section className="wrap playbook">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A SIMPLE WAY TO GET STARTED</span>
            <h2>Your first rally starts here.</h2>
          </div>
          <Link className="text-link" to="/book">
            Let’s play <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="steps-grid">
          {[
            [
              "01",
              "Pick your format",
              "Private 1-on-1 coaching or small groups (2–4 players) for siblings and friends.",
            ],
            [
              "02",
              "Request a time",
              "Choose a Bellingham court and preferred time—no account or login required. Hudson reviews every request.",
            ],
            [
              "03",
              "Hit the court",
              "Bring athletic shoes and water. Tennis balls are always provided, and loaner rackets are available on request.",
            ],
          ].map(([n, title, text]) => (
            <article key={n}>
              <span className="step-number">{n}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap intro split">
        <div>
          <span className="eyebrow">
            BUILT FOR KIDS, TEENS & FIRST-TIME PLAYERS
          </span>
          <h2>
            Patient coaching.
            <br />
            Real varsity experience.
          </h2>
        </div>
        <div>
          <p className="large">
            Clear fundamentals.
            <br />
            Zero country-club pressure.
          </p>
          <p>
            Hi, I’m Hudson. After four years on varsity and a season coaching
            the Squalicum High School C team, I focus on what helps young
            players improve fast: clear mechanics, encouraging feedback, and
            plenty of reps. Whether your child is picking up a racket for the
            first time or preparing for high school tryouts, we’ll work at the
            right pace.
          </p>
          <Link className="text-link" to="/about">
            Get to know your coach <ArrowUpRight size={18} />
          </Link>
        </div>
      </section>
      <section className="section-muted">
        <div className="wrap">
          <div className="section-heading">
            <div>
              <span className="eyebrow">ROOM FOR EVERY KIND OF PLAYER</span>
              <h2>Find your way to play.</h2>
            </div>
            <p>
              No expensive club membership.
              <br />
              Just good tennis.
            </p>
          </div>
          <Prices catalog={catalog} />
        </div>
      </section>
      <section className="wrap split equipment">
        <div className="equipment-graphic">
          <span>
            ALL YOU NEED
            <br />
            IS A LITTLE
            <br />
            <em>curiosity.</em>
          </span>
          <div className="mini-ball" />
        </div>
        <div>
          <span className="eyebrow">FIRST TIME ON COURT?</span>
          <h2>
            Come as you are.
            <br />
            We’ll bring the balls.
          </h2>
          <p>
            New to tennis? No problem. Complimentary rackets are available for
            private lessons, and tennis balls are always provided. Just bring
            athletic shoes, water and a willingness to learn.
          </p>
          <p className="small">
            Three adult rackets and one junior racket available, subject to
            confirmed inventory. No equipment, membership, or enrollment fees.
          </p>
          <Button secondary>Let’s get started</Button>
        </div>
      </section>
      <section className="wrap faq-section">
        <div>
          <span className="eyebrow">GOOD QUESTIONS</span>
          <h2>Before we hit.</h2>
          <Link className="text-link" to="/faq">
            All questions <ArrowUpRight size={18} />
          </Link>
        </div>
        <FAQ short />
      </section>
      {catalog.reviews?.length > 0 && (
        <section className="wrap page">
          <span className="eyebrow">FROM THE COURT</span>
          <h2>Words from our players.</h2>
          {catalog.reviews.map((r: Row, i: number) => (
            <blockquote key={i}>
              <p>{r.body}</p>
              <cite>{r.display_name}</cite>
            </blockquote>
          ))}
        </section>
      )}
      <CTA />
    </main>
  );
}
export function PageHead({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <span className="eyebrow">{label}</span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
function History() {
  return (
    <main className="wrap page">
      <PageHead label="THE WORK BEHIND THE GAME" title="Built on the court.">
        Four years of varsity tennis. Four district appearances. A love of
        improving.
      </PageHead>
      <div className="history-summary">
        {b.highlights.map((t) => (
          <h3 key={t}>{t}</h3>
        ))}
      </div>
      <table>
        <caption>Verified season records</caption>
        <thead>
          <tr>
            <th>Season</th>
            <th>Wins</th>
            <th>Losses</th>
          </tr>
        </thead>
        <tbody>
          {b.history
            .filter((s) => s.recordVerified)
            .map((s) => (
              <tr key={s.season}>
                <td>{s.season}</td>
                <td>{s.wins}</td>
                <td>{s.losses}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="small">
        Additional season records and district placements will be published
        after final verification.
      </p>
      <div className="prose">
        <h2>Experience worth sharing.</h2>
        <p>{b.experience}</p>
        <p>
          Team of the Month recognition in 2023. Three-time varsity team captain
          nominee (sophomore, junior, and senior seasons).
        </p>
      </div>
      <Button />
    </main>
  );
}
function Lessons({ catalog }: { catalog: Row }) {
  return (
    <main className="wrap page">
      <PageHead label="LESSONS & PRICING" title="Good tennis. Within reach.">
        Personalized instruction, clear pricing, and no extra fees for the
        skills you want to work on.
      </PageHead>
      <Prices catalog={catalog} />
      <section className="prose">
        <h2>Build a little momentum.</h2>
        <p>
          {catalog.mode === "live"
            ? "Keep your progress going with a package of 60-minute lessons. Ask Hudson to arrange your package and confirm payment details."
            : "Prepaid packages are planned for 60-minute lessons. No package purchases or payments are accepted during prelaunch."}
        </p>
      </section>
      <div className="package-grid">
        {Object.entries(
          catalog.packages
            ? {
                private: catalog.packages
                  .filter((p: Row) => p.lesson_type === "private")
                  .map((p: Row) => [p.lessons, p.cents]),
                group: catalog.packages
                  .filter((p: Row) => p.lesson_type === "group")
                  .map((p: Row) => [p.lessons, p.cents]),
              }
            : b.packages,
        ).map(([type, packages]) => (
          <div key={type}>
            <h3>
              {type === "private" ? "Private" : "Group · per participant"}
            </h3>
            {(packages as number[][]).map(([count, total]) => (
              <div className="package-row" key={count}>
                <strong>{count} lessons</strong>
                <span>
                  {money(total)} total
                  <small>
                    {money(Math.round(total / count))} / lesson · save{" "}
                    {money(
                      Math.max(
                        0,
                        count *
                          (catalog.pricing?.find(
                            (p: Row) =>
                              p.lesson_type === type && p.duration === 60,
                          )?.cents ?? (type === "private" ? 4000 : 3000)) -
                          total,
                      ),
                    )}
                  </small>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <section className="prose">
        <h2>Make the lesson yours.</h2>
        <p>
          Beginner foundations · High school preparation · Technique development
          · Match preparation · Serving practice · General skill improvement.
        </p>
        <p>
          Select 30, 45, 60, 90, or 120-minute sessions when you request a
          lesson, or include weekly and custom schedule preferences in your
          notes.
        </p>
      </section>
      <CTA />
    </main>
  );
}
const legal: Record<string, { title: string; sections: [string, string][] }> = {
  "/privacy": {
    title: "Privacy policy",
    sections: [
      [
        "Information we collect",
        "We request adult or guardian contact information, lesson preferences, equipment needs, and the details needed to arrange coaching. Do not submit dates of birth, home addresses, schools, or sensitive information about children.",
      ],
      [
        "How information is used",
        "Information supports lesson requests, scheduling, payment records, and customer communication. Private coaching notes are restricted to the administrator. Customer information is not sold or published.",
      ],
      [
        "Service providers",
        "Hosting is provided through Cloudflare Pages, with database services through Supabase and transactional emails through Brevo. Booking requests use server-side rate limiting and validation; admin sign-in uses browser session storage. This site does not use advertising trackers.",
      ],
      [
        "Your choices and retention",
        "You may request access, correction, or deletion of your contact or booking records at any time using the business contact details on the Contact page. No promotional messages are sent without consent.",
      ],
    ],
  },
  "/terms": {
    title: "Terms & conditions",
    sections: [
      [
        "Requests and confirmations",
        "Submitting a request does not reserve a lesson. Hudson personally reviews and confirms the time and court location before an appointment is booked. Recurring requests are individually reviewed.",
      ],
      [
        "Prices and payments",
        "Prices are in US dollars. Group rates are per participant. Cash and Venmo payments are accepted; no credit card details are collected online, and payment instructions are shared only after lesson confirmation.",
      ],
      [
        "Participation",
        "A parent or legal guardian must arrange lessons for minors and complete required participation consent before play. Court-appropriate athletic shoes, water, and safe conduct are required.",
      ],
      [
        "Independent business",
        "Hudson Tennis Coaching is an independent business, unaffiliated with any school or school district. Lesson locations are subject to court availability and school/community schedules.",
      ],
    ],
  },
  "/cancellation": {
    title: "Cancellation policy",
    sections: [
      [
        "Notice",
        "Please provide at least 24 hours’ notice to cancel or reschedule a confirmed lesson.",
      ],
      [
        "Weather",
        "Weather cancellations can be rescheduled at no additional charge and do not deduct package lessons. Hudson will confirm scheduling changes directly by email or phone.",
      ],
      [
        "Packages",
        "Package lessons are tracked per session and weather cancellations preserve your remaining balance. Final refund and expiry terms are confirmed before package purchase.",
      ],
    ],
  },
  "/waiver": {
    title: "Participant waiver & parent consent",
    sections: [
      [
        "Pending final owner/legal approval",
        "This outline summarizes participation consent requirements and is not yet a finalized legal waiver. A parent or guardian must complete approved consent documents prior to on-court participation.",
      ],
      [
        "Safety and participation",
        "Tennis involves physical activity. Players must wear appropriate athletic footwear, bring water, follow coach safety instructions, and disclose any relevant medical considerations before play.",
      ],
      [
        "Children and photographs",
        "A parent or legal guardian must authorize a minor’s participation. Permission to take or publish photographs is separate, optional, and never granted automatically by booking.",
      ],
    ],
  },
};
function Legal({ path }: { path: string }) {
  const p = legal[path];
  return (
    <main className="wrap page prose">
      <PageHead label="BUSINESS POLICIES" title={p.title} />
      <div className="notice">
        Policy draft — pending final owner/legal review before full sign-off.
        {b.email ? ` Questions? Contact ${b.email}.` : ""}
      </div>
      {p.sections.map(([h, t]) => (
        <section key={h}>
          <h2>{h}</h2>
          <p>{t}</p>
        </section>
      ))}
    </main>
  );
}
function Seo() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const path = pathname.replace(/\/+$/, "") || "/";
    const name =
      nav.find(([p]) => p === path)?.[1] ||
      (
        {
          "/": "Tennis lessons in Bellingham",
          "/book": "Book a lesson",
          "/contact": "Contact",
          "/review": "Leave a review",
          "/admin": "Private dashboard",
        } as Record<string, string>
      )[path] ||
      legal[path]?.title ||
      "Hudson Tennis";
    document.title = `${name} | Hudson Tennis Coaching`;
    document
      .querySelector('meta[name="robots"]')
      ?.setAttribute(
        "content",
        path === "/admin" ? "noindex,nofollow" : "index,follow",
      );
  }, [pathname]);
  return null;
}
export function Site() {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Row>({ mode: "prelaunch" });
  useEffect(() => {
    api("catalog")
      .then((c) => {
        for (const key of [
          "biography",
          "experience",
          "email",
          "phone",
          "portrait",
          "actionPhoto",
        ] as const)
          if (typeof c.content?.[key] === "string") b[key] = c.content[key];
        if (
          Array.isArray(c.content?.highlights) &&
          c.content.highlights.every((x: unknown) => typeof x === "string")
        )
          b.highlights = c.content.highlights;
        setCatalog(c);
      })
      .catch(() => {});
  }, []);
  return (
    <>
      <Seo />
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="announcement">
        {catalog.mode === "live"
          ? "Personalized coaching. Bellingham, Washington."
          : "A new season is coming. Join the interest list."}
        <Link to="/book">
          {catalog.mode === "live" ? "Request a lesson" : "Get in touch"} ↗
        </Link>
      </div>
      <header className="wrap header">
        <Link
          className="wordmark"
          to="/"
          aria-label="Hudson Tennis Coaching home"
        >
          <span className="logo-mark">
            H<span>↗</span>
          </span>
          <span>
            HUDSON<small>TENNIS COACHING</small>
          </span>
        </Link>
        <button
          className="menu-toggle"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          className={open ? "open" : ""}
          aria-label="Main navigation"
          onClick={() => setOpen(false)}
        >
          {nav.map(([p, l]) => (
            <NavLink key={p} to={p}>
              {l}
            </NavLink>
          ))}
          <Button />
        </nav>
      </header>
      <div id="content">
        <Routes>
          <Route path="/" element={<Home catalog={catalog} />} />
          <Route
            path="/about"
            element={
              <main className="wrap page">
                <PageHead label="MEET YOUR COACH" title="Hi, I’m Hudson." />
                <div className="split">
                  <TennisArtwork portrait />
                  <div className="prose">
                    <h2>
                      A player first.
                      <br />A coach who gets it.
                    </h2>
                    <p>{b.biography}</p>
                    <p>{b.experience}</p>
                    <p>
                      Whether you’re learning to rally or preparing for a
                      competitive match, our lessons will focus on practical
                      skills and steady progress.
                    </p>
                    <Button />
                  </div>
                </div>
              </main>
            }
          />
          <Route path="/lessons" element={<Lessons catalog={catalog} />} />
          <Route path="/history" element={<History />} />
          <Route
            path="/faq"
            element={
              <main className="wrap page">
                <PageHead label="A FEW THINGS TO KNOW" title="Before we hit." />
                <FAQ />
              </main>
            }
          />
          <Route
            path="/book"
            element={
              <main className="wrap page">
                <PageHead
                  label={
                    catalog.mode === "live"
                      ? "LET’S FIND YOUR NEXT LESSON"
                      : "JOIN THE INTEREST LIST"
                  }
                  title={
                    catalog.mode === "live"
                      ? "Your next good game."
                      : "First in line. First on court."
                  }
                >
                  {catalog.mode === "live"
                    ? "Choose your preferences. Hudson will personally review your request."
                    : "Leave your interest in lessons. We’ll follow up when coaching is ready to begin. No payments or appointments are confirmed yet."}
                </PageHead>
                <div className="booking-layout">
                  <div className="booking-form-card">
                    {catalog.mode === "live" ? (
                      <Booking catalog={catalog} />
                    ) : (
                      <Interest />
                    )}
                  </div>
                  <aside className="booking-aside">
                    <span className="eyebrow">GOOD TO KNOW</span>
                    <h2>
                      A little prep.
                      <br />A great first lesson.
                    </h2>
                    <ul>
                      <li>
                        <Check size={18} /> Tennis balls included
                      </li>
                      <li>
                        <Check size={18} /> Rackets available on request
                      </li>
                      <li>
                        <Check size={18} /> No club membership needed
                      </li>
                    </ul>
                    <p>
                      Hudson personally reviews every request. Your time and
                      court are confirmed before your lesson.
                    </p>
                    <Link className="text-link" to="/faq">
                      Questions? Start here <ArrowUpRight size={16} />
                    </Link>
                  </aside>
                </div>
              </main>
            }
          />
          <Route
            path="/contact"
            element={
              <main className="wrap page">
                <PageHead
                  label="BELLINGHAM, WASHINGTON"
                  title="Let’s talk tennis."
                >
                  Questions about a first lesson, a sibling group, or what to
                  work on next? Start here.
                </PageHead>
                {b.email && (
                  <p>
                    <a href={`mailto:${b.email}`}>{b.email}</a>
                  </p>
                )}
                {b.phone && <p>{b.phone}</p>}
                <Interest />
              </main>
            }
          />
          {Object.keys(legal).map((p) => (
            <Route key={p} path={p} element={<Legal path={p} />} />
          ))}
          <Route
            path="/review"
            element={
              <main className="wrap page">
                <PageHead
                  label="YOUR EXPERIENCE"
                  title="How was your time on court?"
                />
                <Review />
              </main>
            }
          />
          <Route
            path="/admin"
            element={
              <Suspense
                fallback={<p className="wrap page">Loading dashboard…</p>}
              >
                <Admin />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <main className="wrap page">
                <PageHead
                  label="OUT OF BOUNDS"
                  title="Let’s get you back on court."
                />
                <Button to="/">Back home</Button>
              </main>
            }
          />
        </Routes>
      </div>
      <footer>
        <div className="wrap">
          <div className="footer-top">
            <Link className="wordmark" to="/">
              HUDSON<small>TENNIS COACHING</small>
            </Link>
            <p>
              Your game. Your pace.
              <br />
              Bellingham, Washington.
            </p>
            <Link className="text-link" to="/contact">
              Say hello <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="footer-bottom">
            <span>© 2026 Hudson Tennis Coaching</span>
            <div>
              {[
                ["/privacy", "Privacy"],
                ["/terms", "Terms"],
                ["/cancellation", "Cancellation"],
                ["/waiver", "Waiver & consent"],
                ["/admin", "Admin"],
              ].map(([p, l]) => (
                <Link key={p} to={p}>
                  {l}
                </Link>
              ))}
            </div>
          </div>
          <p className="disclaimer">
            Independent coaching. No affiliation with any school or school
            district. Lessons are subject to approved court access.
          </p>
        </div>
      </footer>
    </>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  );
}
