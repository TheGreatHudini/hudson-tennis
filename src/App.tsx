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
function Photo({ portrait = false }: { portrait?: boolean }) {
  const src = portrait ? b.portrait : b.actionPhoto;
  return src ? (
    <img
      className="editorial-photo"
      src={src}
      alt={
        portrait
          ? "Hudson Daughters, tennis coach"
          : "Tennis coaching in Bellingham"
      }
      loading="lazy"
    />
  ) : (
    <div
      className={`court-art ${portrait ? "portrait" : ""}`}
      role="img"
      aria-label="Illustrated tennis court; photography placeholder"
    >
      <div className="court-lines" />
      <div className="ball" />
      <span className="art-label">
        {portrait ? "COACH PORTRAIT" : "BELLINGHAM · WASHINGTON"}
        <small>
          {portrait
            ? "Your photograph goes here"
            : "Court illustration · photography coming soon"}
        </small>
      </span>
      <span className="art-number">
        {portrait ? "HD" : "01 / LOVE THE GAME"}
      </span>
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
            .filter((p) => p.lesson_type === type)
            .map((p) => (
              <div className="price" key={p.id}>
                <strong>{money(p.cents)}</strong>
                <span>
                  / {p.duration} min{i ? " / player" : ""}
                </span>
              </div>
            ))}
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
            Your game.
            <br />
            <em>Your pace.</em>
          </h1>
          <p>
            Personalized tennis coaching for young players in Bellingham,
            Washington.
          </p>
          <div className="actions">
            <Button />
            <Link className="text-link" to="/about">
              Meet Your Coach <ArrowRight size={17} />
            </Link>
          </div>
          <div className="hero-foot">
            <span>Build confidence.</span>
            <span>Develop technique.</span>
            <span>Enjoy the game.</span>
          </div>
        </div>
        <Photo />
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
      <section className="wrap intro split">
        <div>
          <span className="eyebrow">
            A GOOD GAME STARTS WITH A GOOD CONNECTION
          </span>
          <h2>
            A little guidance.
            <br />A lot of possibility.
          </h2>
        </div>
        <div>
          <p className="large">
            Real competitive experience.
            <br />
            Approachable instruction.
          </p>
          <p>
            Hi, I’m Hudson. I help players build strong fundamentals, discover
            their confidence, and enjoy every step forward. From a first swing
            to a spot on the high school team, we’ll work on what matters to
            you.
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
          Team of the Month recognition in 2023. Nominated for team captain
          during sophomore, junior and senior years; not appointed captain.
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
          Prepaid packages are planned for 60-minute lessons. No package
          purchases or payments are accepted during prelaunch.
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
                    {money(Math.max(0, count * (catalog.pricing?.find((p: Row) => p.lesson_type === type && p.duration === 60)?.cents ?? (type === "private" ? 4000 : 3000)) - total))}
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
          Interested in a shorter or longer lesson, weekly sessions, or a custom
          schedule? Include your preferences in your request. Additional
          durations will be published once approved.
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
        "Hosting is planned through Cloudflare, with authentication and database services through Supabase. Turnstile helps protect forms from abuse. Authentication uses browser storage; this site does not use advertising trackers.",
      ],
      [
        "Your choices and retention",
        "You may request access, correction, or deletion through the verified business contact when published. A retention schedule and contact details must be finalized before launch. No promotional messages will be sent without appropriate consent.",
      ],
    ],
  },
  "/terms": {
    title: "Terms & conditions",
    sections: [
      [
        "Requests and confirmations",
        "Submitting a request does not reserve a lesson. Hudson must approve the time and an authorized court. Recurring requests are individually reviewed.",
      ],
      [
        "Prices and payments",
        "Prices are in US dollars. Group rates are per participant. Packages are prepaid; cash and eligible business Venmo payments are planned. No credit card details are collected.",
      ],
      [
        "Participation",
        "A parent or guardian must arrange participation for minors and complete reviewed consent documents. Appropriate shoes, water, and safe conduct are required.",
      ],
      [
        "Independent business",
        "Hudson Tennis Coaching is an independent business, unaffiliated with any school or school district. Proposed court locations are subject to commercial-use permission.",
      ],
    ],
  },
  "/cancellation": {
    title: "Cancellation policy",
    sections: [
      [
        "Notice",
        "The proposed policy asks for at least 24 hours’ notice to cancel or reschedule. Any late-cancellation treatment must be agreed and published before launch; no automatic penalty is imposed by this draft.",
      ],
      [
        "Weather",
        "Weather cancellations can be rescheduled at no additional charge and do not deduct package lessons. Hudson will confirm scheduling changes directly.",
      ],
      [
        "Packages",
        "Package expiry, refunds, and cancellation terms require final review before sales begin.",
      ],
    ],
  },
  "/waiver": {
    title: "Participant waiver & parent consent",
    sections: [
      [
        "Draft for professional review",
        "This is an outline for review, not a completed liability waiver. It must not be relied on as an enforceable release or used to authorize participation before legal and insurance review.",
      ],
      [
        "Topics to finalize",
        "A reviewed document should address physical activity risks, emergency procedures, participant responsibilities, guardian authority, applicable law, and informed consent.",
      ],
      [
        "Children and photographs",
        "A parent or legal guardian must consent to a minor’s participation. Permission to use photographs must be separate, optional, and specific. Booking does not grant photo permission.",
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
        Draft — requires review before launch. This document is not final.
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
    const name =
      nav.find(([p]) => p === pathname)?.[1] ||
      (
        {
          "/": "Tennis lessons in Bellingham",
          "/book": "Book a lesson",
          "/contact": "Contact",
          "/admin": "Private dashboard",
        } as Record<string, string>
      )[pathname] ||
      legal[pathname]?.title ||
      "Hudson Tennis";
    document.title = `${name} | Hudson Tennis Coaching`;
    document
      .querySelector('meta[name="robots"]')
      ?.setAttribute(
        "content",
        pathname === "/admin" ? "noindex,nofollow" : "index,follow",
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
                  <Photo portrait />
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
                {catalog.mode === "live" ? (
                  <Booking catalog={catalog} />
                ) : (
                  <Interest />
                )}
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
