import React from 'react';
import { Sparkles, ArrowRight, BookOpen, Calendar } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import type { ParsedBlogPost } from '../lib/markdown.ts';

export const BlogIndexPage: React.FC<{ posts: ParsedBlogPost[] }> = ({ posts }) => {
  return (
    <SiteLayout activePath="/blog/">
      <div className="site-container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Blog</span>
        </nav>

        <header style={{ marginBottom: 32 }}>
          <div className="eyebrow">Astoraya Research &amp; Guides</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Vedic Astrology Blog
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 10, maxWidth: 680 }}>
            Practical, non-fatalistic guides to Janam Kundli reading, Ashtakoota matching, Dosha cancellations, Dashas, and Panchang timing—grounded in Parashara, K.N. Rao, and Swiss Ephemeris precision.
          </p>
        </header>

        <div className="grid-2" style={{ gap: 20 }}>
          {posts.map((post) => (
            <article key={post.frontmatter.slug} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <span className="badge badge-teal">{post.frontmatter.category}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  {post.frontmatter.publishedAt} · {post.frontmatter.readingMinutes} min
                </span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)' }}>
                <a href={`/blog/${post.frontmatter.slug}/`}>{post.frontmatter.title}</a>
              </h2>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', flex: 1 }}>
                {post.frontmatter.description}
              </p>
              <a href={`/blog/${post.frontmatter.slug}/`} style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--gold)' }}>
                Read guide →
              </a>
            </article>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const BlogPostPage: React.FC<{ post: ParsedBlogPost; related: ParsedBlogPost[] }> = ({ post, related }) => {
  const { frontmatter: fm, bodyHtml } = post;
  const aiHref = buildAppHref({ tab: 'ask', prompt: fm.ctaAiPrompt });

  return (
    <SiteLayout activePath={`/blog/${fm.slug}/`}>
      <div className="site-container" style={{ maxWidth: 840 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/blog/">Blog</a>
          <span>/</span>
          <span>{fm.category}</span>
        </nav>

        <article>
          <header style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <span className="badge badge-teal">{fm.category}</span>
              <span className="badge">
                <Calendar size={12} /> {fm.updatedAt || fm.publishedAt}
              </span>
              <span className="badge">
                <BookOpen size={12} /> {fm.readingMinutes} min read
              </span>
            </div>

            <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)', marginBottom: 12 }}>
              {fm.title}
            </h1>
            <p style={{ fontSize: 16.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
              {fm.description}
            </p>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              By <strong style={{ color: 'var(--text-secondary)' }}>{fm.author}</strong> · Reviewed via{' '}
              <a href="/methodology/" style={{ color: 'var(--teal)' }}>{fm.reviewer}</a>
            </div>
          </header>

          {/* Direct Answer Summary for AI Search & Readers */}
          <aside className="quick-answer-box">
            <div className="eyebrow" style={{ marginBottom: 6 }}>Quick Answer</div>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>{fm.quickAnswer}</p>
          </aside>

          {/* Rendered Markdown Body */}
          <div className="prose" dangerouslySetInnerHTML={{ __html: bodyHtml }} />

          {/* Dual CTA Strip */}
          <section className="card card-gold" style={{ marginTop: 34, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ maxWidth: 480 }}>
              <div className="eyebrow">Apply This To Your Own Chart</div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginTop: 4 }}>
                Check your placement free, then ask AI Kundli
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                Run deterministic calculations instantly with zero login, or sign in with Google to ask Astoraya AI across your D1, D9, Shadbala, and active Dasha.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href={fm.ctaToolHref} className="btn btn-outline">{fm.ctaToolLabel}</a>
              <a href={aiHref} className="btn btn-primary">
                <Sparkles size={14} /> Open AI Kundli <ArrowRight size={14} />
              </a>
            </div>
          </section>

          {/* FAQs */}
          {fm.faqs.length > 0 && (
            <section className="card" style={{ marginTop: 28 }}>
              <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)', marginBottom: 8 }}>
                Frequently Asked Questions
              </h2>
              <div>
                {fm.faqs.map((faq) => (
                  <div key={faq.question} className="faq-item">
                    <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>
                      {faq.question}
                    </h3>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </article>

        {related.length > 0 && (
          <section style={{ marginTop: 36 }}>
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 14 }}>
              Continue Reading
            </h2>
            <div className="grid-2">
              {related.slice(0, 2).map((r) => (
                <a key={r.frontmatter.slug} href={`/blog/${r.frontmatter.slug}/`} className="card">
                  <div className="eyebrow">{r.frontmatter.category}</div>
                  <div className="serif-title" style={{ fontSize: 18, color: 'var(--text-main)', marginTop: 6 }}>
                    {r.frontmatter.title}
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </SiteLayout>
  );
};
