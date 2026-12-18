import React from 'react';
import { ShieldCheck, Cpu, BookOpen, Code2, Sparkles, ArrowRight, Compass, CheckCircle2 } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { SITE_ORIGIN, buildAppHref } from '../config.ts';

export const ABOUT_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'Who created Astoraya and how are calculations verified?',
    answer: 'Astoraya (developed by Evertrail Labs) combines server-side Swiss Ephemeris astronomical math under Lahiri Chitra Paksha ayanamsha with deterministic Parashari, Jaimini, KP, and Tajaka evaluation rules tested against AstroSage golden reference fixtures.',
  },
  {
    question: 'Why are 18 calculators and 940+ reference guides completely free without login?',
    answer: 'Basic astronomical literacy—Janam Kundli, Gun Milan, Panchang, Choghadiya, Sade Sati, Dashas, Daily Horoscopes, and Moolank Numerology—should be transparent and barrier-free. Sign-in applies only to AI Astrologer sessions and optional multi-device profile sync.',
  },
  {
    question: 'What is Astoraya’s anti-fearmongering editorial standard?',
    answer: 'Unlike clickbait sites that flag Kaal Sarp, Mangal Dosha, or Sade Sati as automatic curses to upsell expensive pujas, Astoraya evaluates classical Bhanga cancellations and Bhinna Ashtakavarga cushions automatically on every chart.',
  },
];

export const AboutPage: React.FC = () => {
  return (
    <SiteLayout activePath="/about/">
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>About Astoraya &amp; Editorial Authority</span>
        </nav>

        <header style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">Swiss Ephemeris Observatory</span>
            <span className="badge badge-teal">Zero-Superstition Jyotish Charter</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            About <span style={{ color: 'var(--gold)' }}>Astoraya</span> — Precision Vedic Astrology &amp; AI Transparency
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 780 }}>
            Astoraya is built to replace horoscope guesswork, hallucinating chatbots, and fear-driven commercial remedies with transparent astronomical calculations and classical Parashari, Jaimini, and KP Jyotish.
          </p>
        </header>

        <section className="grid-3" style={{ gap: 16, marginBottom: 26 }}>
          <div className="card">
            <Cpu size={20} style={{ color: 'var(--gold)', marginBottom: 8 }} />
            <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--text-main)' }}>
              1. Ephemeris First
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              All planetary degrees, D1–D60 Vargas, Shadbala, 337-pt Ashtakavarga, and Vimshottari/Chara/Yogini Dashas run deterministically on our server before any AI interpretation begins.
            </p>
          </div>
          <div className="card">
            <ShieldCheck size={20} style={{ color: 'var(--teal)', marginBottom: 8 }} />
            <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--text-main)' }}>
              2. Cancellation Audits
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              Every Mangal Dosha and Nadi check automatically tests classical exemptions (Kuja Bhanga, Chatur-Naadi, Pancha-Naadi) instead of generating alarmist flags.
            </p>
          </div>
          <div className="card">
            <BookOpen size={20} style={{ color: 'var(--gold)', marginBottom: 8 }} />
            <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--text-main)' }}>
              3. Bilingual Clarity
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              Built for global English and Indian English/Hinglish readers—explaining Sanskrit terms (Lagna, Rashi, Aaj Ka Rashifal, Gun Milan, Gochar) clearly without intimidation.
            </p>
          </div>
        </section>

        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>Editorial, Research &amp; Engineering Standards</h2>
          <ul>
            <li><strong>Primary Reference Authorities:</strong> *Brihat Parashara Hora Shastra* (BPHS), *Laghu Parashari*, *Phaladeepika*, *Jaimini Sutras*, Krishnamurti Paddhati (*KP*), and modern empirical methods taught by K.N. Rao and B.V. Raman.</li>
            <li><strong>Automated Test Conformance:</strong> Our core planetary engine and Panchang modules undergo continuous test verification across 25 automated test suites and golden reference fixtures ([Inspect Methodology](/methodology/)).</li>
            <li><strong>Responsible Ethics &amp; Corrections Policy:</strong> Astoraya never generates fatalistic claims about lifespan or calamity, does not sell paid ritual remedies or affiliate gemstones, and accepts factual corrections or feedback directly at <a href="mailto:evertraillabs@gmail.com">evertraillabs@gmail.com</a>.</li>
            <li><strong>Data Sovereignty &amp; Privacy:</strong> Zero third-party ad trackers. Free calculators operate statelessly without login; view full <a href="/privacy.html">Privacy Policy</a> and <a href="/terms.html">Terms</a>.</li>
          </ul>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            About Astoraya FAQs
          </h2>
          {ABOUT_FAQS.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Publish With Astoraya</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Want to add free Vedic Kundli, Panchang, or Gun Milan badges to your site?
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/embed/" className="btn btn-outline">
              <Code2 size={14} /> Free Website Badges &amp; Widgets
            </a>
            <a href={buildAppHref({ tab: 'ask' })} className="btn btn-primary">
              <Sparkles size={14} /> Launch AI Astrologer <ArrowRight size={14} />
            </a>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
};

const EMBED_SNIPPETS = [
  {
    id: 'kundli-badge',
    title: 'Free Janam Kundli Calculator Card',
    desc: 'Ideal for wellness blogs, personal portfolios, and Vedic study portals.',
    code: `<div style="padding:14px 18px;border:1px solid #d9ab50;border-radius:12px;background:#0e121c;color:#f4f0e8;font-family:sans-serif;max-width:340px;">
  <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#4fd1c5;font-weight:700;">Swiss Ephemeris Astrology</div>
  <div style="font-size:18px;font-weight:700;margin:4px 0 6px;color:#f3cb74;">Free Janam Kundli Online</div>
  <p style="font-size:13px;color:#b8c1d1;margin:0 0 10px;">Compute your Lagna, Moon Rashi, D9 Navamsha & Dashas instantly.</p>
  <a href="${SITE_ORIGIN}/tools/free-kundli/?utm_source=partner_embed" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:8px;background:#d9ab50;color:#111;font-weight:700;text-decoration:none;font-size:13px;">Check Free Kundli on Astoraya →</a>
</div>`,
  },
  {
    id: 'milan-badge',
    title: '36-Point Kundli Matching Widget Link',
    desc: 'Built for Indian wedding blogs, family event sites, and compatibility guides.',
    code: `<div style="padding:14px 18px;border:1px solid #4fd1c5;border-radius:12px;background:#0e121c;color:#f4f0e8;font-family:sans-serif;max-width:340px;">
  <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#f3cb74;font-weight:700;">Ashtakoota + Nadi Bhanga Audit</div>
  <div style="font-size:18px;font-weight:700;margin:4px 0 6px;color:#ffffff;">Free Kundli Milan (36 Gunas)</div>
  <p style="font-size:13px;color:#b8c1d1;margin:0 0 10px;">Verify Nadi Dosha cancellations, Bhakoot & Mangal compatibility free.</p>
  <a href="${SITE_ORIGIN}/tools/kundli-milan/?utm_source=partner_embed" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:8px;background:#4fd1c5;color:#111;font-weight:700;text-decoration:none;font-size:13px;">Open Kundli Matching on Astoraya →</a>
</div>`,
  },
  {
    id: 'panchang-horoscope',
    title: 'Daily Horoscope & Panchang Citation Link',
    desc: 'Great for daily calendar roundups, cultural newsletters, and educational footnotes.',
    code: `<p style="font-size:14px;font-family:sans-serif;">Today’s <a href="${SITE_ORIGIN}/horoscope/?utm_source=partner_cite" target="_blank" rel="noopener">Daily Horoscope &amp; Aaj Ka Rashifal</a> and <a href="${SITE_ORIGIN}/tools/panchang/?utm_source=partner_cite" target="_blank" rel="noopener">Sunrise Panchang &amp; Rahu Kaal</a> powered by <strong>Astoraya Swiss Ephemeris</strong>.</p>`,
  },
];

export const EmbedPage: React.FC = () => {
  return (
    <SiteLayout activePath="/embed/">
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Free Astrology Widgets &amp; Citation Snippets</span>
        </nav>

        <header style={{ marginBottom: 24 }}>
          <div className="eyebrow">For Publishers, Wedding Blogs &amp; Developers</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Free Vedic Astrology Widgets &amp; Embeddable Tools
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 760 }}>
            Add instant Swiss Ephemeris Janam Kundli, 36-point Kundli Matching, and Daily Horoscope links to your blog, wedding site, or community resource—100% free with zero API keys or tracking pixels.
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 28 }}>
          {EMBED_SNIPPETS.map((item) => (
            <section key={item.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)' }}>{item.title}</h2>
                <span className="badge badge-teal"><CheckCircle2 size={11} /> Clean HTML Snippet</span>
              </div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 0 }}>{item.desc}</p>
              <pre
                style={{
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: 14,
                  overflowX: 'auto',
                  fontSize: 12.5,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-main)',
                  margin: 0,
                }}
              >
                {item.code}
              </pre>
            </section>
          ))}
        </div>

        <section className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Open Reference &amp; Verification</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Read Astoraya’s calculation methodology &amp; ephemeris benchmark docs
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/about/" className="btn btn-outline">About Astoraya</a>
            <a href="/tools/free-kundli/" className="btn btn-primary">
              <Compass size={14} /> Try Free Kundli Tool
            </a>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
};
