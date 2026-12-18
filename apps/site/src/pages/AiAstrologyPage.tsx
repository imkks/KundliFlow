import React from 'react';
import { Sparkles, ArrowRight, ShieldCheck, Cpu, Database, CheckCircle2, Compass } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';

export const AI_ASTROLOGY_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'Why does Astoraya AI Kundli beat ChatGPT or generic chatbots for Vedic astrology?',
    answer: 'General chatbots guess planetary signs from memory and frequently confuse Western tropical degrees with Lahiri sidereal Kundlis. Astoraya computes exact Swiss Ephemeris longitudes, D1–D60 Vargas, Shadbala, Ashtakavarga, and Dashas on our server first, then grounds AI responses through verified chart-database citations.',
  },
  {
    question: 'Can I generate my Janam Kundli, Gun Milan, and Dashas without signing in?',
    answer: 'Yes. All 18 interactive calculators (Free Kundli, 36-point Kundli Milan, Moolank & Bhagyank Numerology, Choghadiya, Rahu Kaal, Kaal Sarp, Mangal Dosha, Sade-Sati, Navamsha, Ashtakavarga, Jaimini, and KP Sub-Lords) plus all 945+ canonical guides work freely without creating an account. Sign-in is requested only when launching AI Kundli.',
  },
  {
    question: 'What classical Jyotish traditions does AI Kundli synthesize?',
    answer: 'The engine combines Brihat Parashara Hora Shastra (BPHS), Laghu Parashari Dasha exceptions, K.N. Rao’s empirical Double Transit and Chara Dasha techniques, B.V. Raman & Muhurta Chintamani Bhanga cancellations, Jaimini Karakas/Arudhas, and Krishnamurti Paddhati (KP) sub-lords.',
  },
  {
    question: 'Does AI Kundli ever promote fearmongering, fake curses, or paid ritual upsells?',
    answer: 'Never. Every Dosha flag automatically audits classical cancellations (Mangal Dosha Bhanga, Chatur/Pancha-Naadi exemptions, Kemadruma Bhanga) and excludes fatalistic predictions regarding death, severe calamity, or upsell remedies.',
  },
];

export const AiAstrologyPage: React.FC = () => {
  return (
    <SiteLayout activePath="/ai-astrology/">
      <div className="site-container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>AI Astrologer Online</span>
        </nav>

        <header style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">Swiss Ephemeris + Tool-Grounded LLM</span>
            <span className="badge badge-gold">English &amp; Hinglish Friendly · Parashari · KP</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 40, color: 'var(--text-main)' }}>
            <span style={{ color: 'var(--gold)' }}>AI Astrologer Online</span> — Ask Your Astrology Questions
          </h1>
          <p style={{ fontSize: 16.5, color: 'var(--text-secondary)', marginTop: 10, maxWidth: 780 }}>
            Ask career, shaadi/marriage timing, Shani Sade Sati, or Dasha questions to an AI Astrologer built on deterministic Swiss Ephemeris math and verified chart citations—never hallucinated signs.
          </p>
        </header>

        {/* Interactive Client-Hydrated Prompt Launcher */}
        <section style={{ marginBottom: 28 }}>
          <div data-widget="ai-launcher">
            <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div className="eyebrow">Evidence-Verified Vedic AI</div>
                <div className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 4 }}>
                  Launch AI Kundli With Your Birth Chart
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/tools/free-kundli/" className="btn btn-outline">
                  <Compass size={14} /> Generate Free Kundli First
                </a>
                <a href={buildAppHref({ tab: 'ask' })} className="btn btn-primary">
                  <Sparkles size={14} /> Open AI Kundli <ArrowRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Layer Deterministic Pipeline */}
        <section className="grid-3" style={{ marginBottom: 28 }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gold)', marginBottom: 8 }}>
              <Cpu size={18} />
              <strong style={{ fontSize: 16 }}>1. Swiss Ephemeris Geometry</strong>
            </div>
            <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>
              Computes exact Lahiri Chitra Paksha or KP longitudes across D1–D60 Vargas, Sripati Bhava Chalit cusps, 6-fold Shadbala Rupas, and 337-point Ashtakavarga before prompting AI.
            </p>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--teal)', marginBottom: 8 }}>
              <Database size={18} />
              <strong style={{ fontSize: 16 }}>2. Chart SQLite &amp; 575+ Rules</strong>
            </div>
            <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>
              Evaluates classical Parashari Bhava Phala, Bhavesha lordship links, Arudhas, and K.N. Rao Double Transits into a verifiable workspace that AI queries step by step.
            </p>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gold)', marginBottom: 8 }}>
              <ShieldCheck size={18} />
              <strong style={{ fontSize: 16 }}>3. Citation Verification Loop</strong>
            </div>
            <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>
              Checks generated explanations against observed tool outputs and automatic Dosha Bhanga rules—blocking invented degrees, unsupported claims, and fear-based upsells.
            </p>
          </div>
        </section>

        {/* Generic Chatbot vs Astoraya Table */}
        <section className="card" style={{ marginBottom: 28 }}>
          <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)', marginBottom: 12 }}>
            Astoraya AI Kundli vs. Generic AI Chatbots
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Vedic Requirement</th>
                  <th>Generic LLM / ChatGPT</th>
                  <th>Astoraya Verified AI Kundli</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Sidereal Lahiri Degrees &amp; Lagna</strong></td>
                  <td style={{ color: 'var(--amber)' }}>Guessed from memory; often mixes Western tropical signs</td>
                  <td style={{ color: 'var(--teal)' }}><strong>Exact Swiss Ephemeris</strong> anchored to historical IANA timezones</td>
                </tr>
                <tr>
                  <td><strong>D9 Navamsha &amp; D10 Dashamsha</strong></td>
                  <td style={{ color: 'var(--amber)' }}>Frequently hallucinates division boundaries</td>
                  <td style={{ color: 'var(--teal)' }}><strong>All 20 harmonic Vargas (D1–D60)</strong> computed deterministically</td>
                </tr>
                <tr>
                  <td><strong>3-Level Vimshottari &amp; Gochar</strong></td>
                  <td style={{ color: 'var(--amber)' }}>Fabricated Antardasha date ranges</td>
                  <td style={{ color: 'var(--teal)' }}>Exact MD/AD/PD + Saturn/Jupiter Double Transit &amp; SAV bindus</td>
                </tr>
                <tr>
                  <td><strong>Dosha Cancellations (Bhanga)</strong></td>
                  <td style={{ color: 'var(--amber)' }}>Surface-level fear warnings or vague disclaimers</td>
                  <td style={{ color: 'var(--teal)' }}>Audits Kuja Bhanga, Chatur/Pancha-Naadi, &amp; Kemadruma Bhanga automatically</td>
                </tr>
                <tr>
                  <td><strong>Hallucination Guardrail</strong></td>
                  <td style={{ color: 'var(--amber)' }}>Unverified fluent text</td>
                  <td style={{ color: 'var(--teal)' }}>Post-generation verifier validates cited evidence IDs against chart DB</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Example Grounded AI Kundli Reading Showcase */}
        <section className="card" style={{ marginBottom: 28 }}>
          <div className="eyebrow">Sample Evidence-Verified Reasoning Walkthrough</div>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', margin: '6px 0 12px' }}>
            What an AI Kundli Answer Looks Like Inside Astoraya
          </h2>
          <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', marginBottom: 12 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--gold)' }}>USER QUESTION</div>
            <p style={{ margin: '4px 0 0', color: 'var(--text-main)' }}>
              &ldquo;Why did my career accelerate right after shifting into Mercury Antardasha inside Saturn Mahadasha (Shani MD / Budha AD)?&rdquo;
            </p>
          </div>
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(79,191,159,0.06)', border: '1px solid var(--teal-border)', fontSize: 14, color: 'var(--text-secondary)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--teal)', marginBottom: 6 }}>ASTORAYA VERIFIED SYNTHESIS</div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>
                <CheckCircle2 size={13} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--teal)', marginRight: 5 }} />
                <strong>Functional Roles (`Taurus Lagna`):</strong> Saturn is your Yogakaraka 9th &amp; 10th lord, while Mercury rules 2nd wealth &amp; 5th discernment—sitting strong in D10 Dashamsha.
              </li>
              <li>
                <CheckCircle2 size={13} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--teal)', marginRight: 5 }} />
                <strong>Mutual Separation &amp; Shadbala:</strong> Mercury stands 5th from natal Saturn (5/9 Trikona ease) with 118% Shadbala Rupa requirement met.
              </li>
              <li>
                <CheckCircle2 size={13} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--teal)', marginRight: 5 }} />
                <strong>Transit Trigger:</strong> Transiting Jupiter &amp; Saturn simultaneously aspected your 10th-house Aquarius sign carrying <strong>32 SAV bindus</strong>—unlocking formal promotion inside the Mercury Pratyantardasha window.
              </li>
            </ul>
          </div>
        </section>

        {/* FAQs */}
        <section className="card" style={{ marginBottom: 26 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {AI_ASTROLOGY_FAQS.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Ready When You Are</div>
            <div className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 4 }}>
              Compute your chart free first, or jump straight into AI Kundli
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/" className="btn btn-outline">Browse All 18 Free Tools</a>
            <a href="/compare/" className="btn btn-outline">Compare AI Accuracy</a>
            <a href={buildAppHref({ tab: 'ask' })} className="btn btn-primary">
              <Sparkles size={14} /> Open AI Kundli (Sign In) <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};
