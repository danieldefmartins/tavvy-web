/** Our story: where the name comes from. */
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import PlainPage from '../components/PlainPage';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function AboutUs() {
  const copy = useReleaseCopy();
  return <>
    <Head>
      <title>Our Story - Tavvy</title>
      <link rel="canonical" href="https://tavvy.com/about-us" />
      <meta name="description" content="Discover the story behind Tavvy - a platform born from love, resilience, and the belief that technology should guide, support, and care." key="description" />
      <meta property="og:title" content="Our Story - Tavvy" key="og:title" />
      <meta property="og:description" content="Discover the story behind Tavvy - a platform born from love, resilience, and the belief that technology should guide, support, and care." key="og:description" />
      <meta property="og:type" content="website" key="og:type" />
      <meta property="og:url" content="https://tavvy.com/about-us" key="og:url" />
    </Head>
    {/* The family's own words. Do not reword or shorten them. */}
    <PlainPage title="A Name. A Meaning. A Story.">
      <p>Tavvy wasn’t born as just a name. It became a meaning.</p>
      <p>When I chose the name Tavvy, it sounded warm, friendly, human. A name that felt easy to say, easy to trust, easy to remember.</p>
      <p>It didn’t feel like a tech company or an app — it felt like someone. Like a companion. Like something that walks with you.</p>
      <p>Later, I discovered something that stopped me in my tracks.</p>
      <h2>TAVI: Transcatheter Aortic Valve Implantation</h2>
      <p>TAVI — pronounced exactly like Tavvy — is the name of the life-saving heart procedure my son Bryan will likely need to undergo, possibly more than once, throughout his life.</p>
      <p>That moment changed everything.</p>
      <p>TAVI is a procedure designed to restore flow, to give the heart a second chance, to allow life to keep moving forward when the path isn’t easy. It exists to reduce risk, to bring clarity, to help people live better lives when they need help the most.</p>
      <p>And suddenly, Tavvy wasn’t just a name anymore. It was a mirror of our story.</p>
      <h2>The heart behind Tavvy</h2>
      <p>Bryan’s journey taught us what it means to trust systems we don’t fully understand. To rely on experts. To hope that the right decision, at the right moment, can change everything.</p>
      <p>It taught us resilience, patience, and the value of guidance when you’re facing something bigger than yourself. That’s exactly what Tavvy is meant to be.</p>
      <p>Tavvy exists to guide. To reduce uncertainty. To help people make better decisions with confidence.</p>
      <p>Just like TAVI supports a heart when it needs it most, Tavvy supports people when they’re choosing where to go, who to trust, what to experience, and how to live better moments with the people they love.</p>
      <p>The connection wasn’t planned. It was discovered. And sometimes, the most meaningful things are.</p>
      <p>Tavvy carries Bryan’s story quietly inside it — a reminder that behind technology, data, and design, there is life. There are families. There are second chances. There is love.</p>
      <p>Tavvy isn’t just about places, experiences, or reviews. It’s about care. It’s about trust. It’s about moving forward, even when the road is uncertain.</p>
      <p>Just like our son did. Just like he still does — every single day.</p>
      <Link href="/app" className="go">{copy('Go to Tavvy')}</Link>
      <p className="more"><a href="https://apps.apple.com/app/id6757459028" target="_blank" rel="noopener noreferrer">{copy('Get the iPhone app')}</a> <a href="mailto:support@tavvy.com">{copy('Contact us')}</a></p>
    </PlainPage>
    <style jsx global>{`
.plain .go{display:flex;align-items:center;justify-content:center;min-height:54px;margin-top:32px;border-radius:17px;background:var(--accent);color:#fff;font-weight:700;text-decoration:none}
.plain main .more{display:flex;flex-wrap:wrap;justify-content:center;gap:0 28px;margin-top:10px}.plain .more a{display:inline-flex;align-items:center;min-height:44px}
    `}</style>
  </>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
