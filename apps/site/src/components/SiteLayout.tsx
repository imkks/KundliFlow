import React from 'react';
import { Sparkles } from 'lucide-react';
import { buildAppHref } from '../config.ts';

interface SiteLayoutProps {
  activePath?: string;
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ activePath = '/', children }) => {
  const navItems = [
    { href: '/tools/free-kundli/', label: 'Free Kundli' },
    { href: '/tools/kundli-milan/', label: 'Kundli Milan' },
    { href: '/tools/panchang/', label: 'Panchang' },
    { href: '/dasha/', label: 'Dashas' },
    { href: '/blog/', label: 'Blog' },
    { href: '/nakshatras/', label: 'Nakshatras' },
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
              <div className="eyebrow" style={{ marginBottom: 10 }}>Free Vedic Tools</div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <li><a href="/tools/free-kundli/">Free Janam Kundli Generator</a></li>
                <li><a href="/tools/kundli-milan/">Kundli Milan &amp; 36-Pt Gun Milan</a></li>
                <li><a href="/tools/vimshottari-dasha/">Vimshottari Dasha Calculator</a></li>
                <li><a href="/tools/nakshatra-finder/">Janma Nakshatra &amp; Rashi Finder</a></li>
                <li><a href="/tools/baby-names/">Baby Names by Nakshatra &amp; Pada</a></li>
                <li><a href="/tools/panchang/">Daily Panchang &amp; Rahu Kaal</a></li>
                <li><a href="/tools/mangal-dosha/">Mangal Dosha &amp; Bhanga Checker</a></li>
                <li><a href="/tools/sade-sati/">Shani Sade-Sati Calculator</a></li>
              </ul>
            </div>

            <div>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Knowledge &amp; Trust</div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                <li><a href="/blog/">Vedic Astrology Blog &amp; 2027 Rashifal</a></li>
                <li><a href="/dasha/">81 Mahadasha–Antardasha Guides</a></li>
                <li><a href="/kundli-matching/">729 Nakshatra Compatibility Pairs</a></li>
                <li><a href="/vedic-astrology/planets/">108 Planet-in-House Guides</a></li>
                <li><a href="/vedic-astrology/house-lords/">144 House-Lord Guides</a></li>
                <li><a href="/nakshatras/">27 Nakshatras &amp; Pada Guide</a></li>
                <li><a href="/case-studies/">Historical Kundli Case Studies</a></li>
                <li><a href="/yogas/">Classical Yogas &amp; Doshas</a></li>
                <li><a href="/panchang/">Daily Panchang by City</a></li>
                <li><a href="/methodology/">Calculation Methodology &amp; Ephemeris</a></li>
                <li><a href="/privacy.html">Privacy Policy</a> · <a href="/terms.html">Terms</a> · <a href="/llms.txt">llms.txt</a></li>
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
