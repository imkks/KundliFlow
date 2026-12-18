import React from 'react';
import { Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import { buildAppHref } from '../config.ts';

interface SiteLayoutProps {
  activePath?: string;
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ activePath = '/', children }) => {
  const navItems = [
    { href: '/tools/', label: 'Free Tools' },
    { href: '/horoscope/', label: 'Horoscope' },
    { href: '/zodiac-signs/', label: 'Zodiac' },
    { href: '/tools/kundli-milan/', label: 'Kundli Milan' },
    { href: '/ai-astrology/', label: 'AI Astro' },
    { href: '/blog/', label: 'Blog' },
  ];

  const aiHref = buildAppHref({ tab: 'ask' });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="site-container site-header-inner">
          <a href="/" className="site-brand">
            <img
              src="/astoraya-icon.svg"
              alt="Astoraya"
              width={28}
              height={28}
              style={{ borderRadius: 7 }}
            />
            <span>Astoraya</span>
          </a>

          <nav className="site-nav" aria-label="Primary navigation">
            {navItems.map((item) => {
              const isActive =
                activePath === item.href ||
                (item.href !== '/' && activePath.startsWith(item.href));
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`site-nav-link ${isActive ? 'is-active' : ''}`}
                >
                  {item.label}
                </a>
              );
            })}

            <div className="theme-toggle" role="radiogroup" aria-label="Color theme" data-theme-toggle>
              <button
                type="button"
                role="radio"
                aria-checked="false"
                aria-label="Light theme"
                title="Light theme (Solar Manuscript)"
                data-theme-choice="light"
                className="theme-toggle-btn"
              >
                <Sun size={13} />
              </button>
              <button
                type="button"
                role="radio"
                aria-checked="true"
                aria-label="System theme"
                title="System theme (matches OS)"
                data-theme-choice="system"
                className="theme-toggle-btn is-active"
              >
                <Monitor size={13} />
              </button>
              <button
                type="button"
                role="radio"
                aria-checked="false"
                aria-label="Dark theme"
                title="Dark theme (Obsidian Observatory)"
                data-theme-choice="dark"
                className="theme-toggle-btn"
              >
                <Moon size={13} />
              </button>
            </div>

            <a href={aiHref} className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 13 }}>
              <Sparkles size={14} /> AI Kundli
            </a>
          </nav>
        </div>
      </header>

      <main style={{ flex: 1, padding: '32px 0 24px' }}>{children}</main>

      <footer className="site-footer">
        <div className="site-container">
          <div className="grid-3" style={{ gap: 28, marginBottom: 28 }}>
            <div>
              <div className="serif-title" style={{ color: 'var(--gold)', fontSize: 18, marginBottom: 8 }}>
                Astoraya Vedic Observatory
              </div>
              <p style={{ lineHeight: 1.6 }}>
                Deterministic Swiss Ephemeris Jyotish calculations paired with verified classical Parashari, Jaimini, and Tajaka AI analysis.
              </p>
              <div style={{ marginTop: 14 }}>
                <a href={aiHref} className="btn btn-primary" style={{ fontSize: 12.5, padding: '7px 13px' }}>
                  <Sparkles size={13} /> Open AI Kundli
                </a>
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>18 Free Vedic Tools</div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <li><a href="/tools/">All 18 Free Calculators Hub</a></li>
                <li><a href="/tools/free-kundli/">Free Janam Kundli Generator</a></li>
                <li><a href="/tools/kundli-milan/">Kundli Milan &amp; 36-Pt Gun Milan</a></li>
                <li><a href="/tools/numerology-calculator/">Moolank &amp; Bhagyank Numerology</a></li>
                <li><a href="/tools/choghadiya/">Today&apos;s Choghadiya &amp; Muhurta</a></li>
                <li><a href="/tools/rahu-kaal/">Rahu Kaal &amp; Abhijit Today</a></li>
                <li><a href="/tools/kaal-sarp-dosha/">Kaal Sarp &amp; Nodal Dosha Checker</a></li>
                <li><a href="/tools/mangal-dosha/">Mangal Dosha &amp; Bhanga Checker</a></li>
                <li><a href="/tools/sade-sati/">Shani Sade-Sati Calculator</a></li>
                <li><a href="/tools/vimshottari-dasha/">Vimshottari Dasha Timeline</a></li>
                <li><a href="/tools/moon-sign-calculator/">Moon Sign (Rashi) &amp; Lagna</a></li>
                <li><a href="/tools/navamsha-chart/">D9 Navamsha &amp; Vargas (D1–D60)</a></li>
                <li><a href="/tools/yoga-calculator/">Raj Yoga &amp; Dhana Calculator</a></li>
                <li><a href="/tools/ashtakavarga-calculator/">Ashtakavarga &amp; Shadbala</a></li>
                <li><a href="/tools/jaimini-karakas/">Atmakaraka, AL &amp; Jaimini</a></li>
                <li><a href="/tools/kp-astrology-calculator/">KP System &amp; Sub-Lord Calculator</a></li>
              </ul>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Knowledge, Horoscope &amp; Trust</div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <li><a href="/ai-astrology/"><strong>AI Astrologer Online (AI Kundli)</strong></a></li>
                <li><a href="/horoscope/"><strong>Daily Horoscope 2026 (Aaj Ka Rashifal)</strong></a></li>
                <li><a href="/zodiac-signs/"><strong>12 Vedic Zodiac Signs (Mesha–Meena)</strong></a></li>
                <li><a href="/zodiac-compatibility/"><strong>78 Zodiac Love Compatibility Pairs</strong></a></li>
                <li><a href="/blog/">Vedic Astrology Blog &amp; 2027 Rashifal</a></li>
                <li><a href="/dasha/">9 Mahadasha &amp; 81 Antardasha Guides</a></li>
                <li><a href="/kundli-matching/">378 Canonical Nakshatra Matching Pairs</a></li>
                <li><a href="/vedic-astrology/planets/">108 Planet-in-House Guides</a></li>
                <li><a href="/vedic-astrology/house-lords/">144 House-Lord Guides</a></li>
                <li><a href="/nakshatras/">27 Nakshatras &amp; Pada Guide</a></li>
                <li><a href="/case-studies/">Historical Kundli Case Studies</a></li>
                <li><a href="/yogas/">Classical Yogas &amp; Doshas</a></li>
                <li><a href="/panchang/">Daily Panchang by City</a></li>
                <li><a href="/about/"><strong>About Astoraya</strong></a> · <a href="/compare/">Compare</a> · <a href="/embed/">Widgets</a></li>
                <li><a href="/methodology/">Methodology &amp; Ephemeris</a> · <a href="/.well-known/ai-facts.json">AI Facts</a></li>
                <li><a href="/sitemap/">HTML Sitemap</a> · <a href="/sitemap.xml">XML Sitemap</a> · <a href="/llms.txt">llms.txt</a></li>
                <li><a href="/privacy.html">Privacy Policy</a> · <a href="/terms.html">Terms</a></li>
              </ul>
            </div>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 18,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: 12,
            }}
          >
            <span>© {new Date().getFullYear()} Astoraya · Precision Vedic Observatory</span>
            <span>Lahiri Chitra Paksha Ayanamsha · Swiss Ephemeris Precision</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
