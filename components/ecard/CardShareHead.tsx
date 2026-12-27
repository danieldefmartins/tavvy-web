import Head from 'next/head';
import type { CardData } from '../../lib/ecard/publicCardTypes';

/** What people see when a card link is shared or found in search. Phone and email stay on the card itself. */
export function cardShareText(card: CardData) {
  const civic = /^(civic-card|politician)/.test(card.templateId || '');
  const name = card.fullName || card.company || 'Tavvy eCard';
  const role = civic ? card.officeRunningFor || card.title : card.title;
  const title = role ? `${name} · ${role}` : name;
  const facts = civic
    ? [card.partyName, card.ballotNumber, card.region, card.campaignSlogan]
    : [card.company && card.company !== name ? card.company : '', [card.city, card.state].filter(Boolean).join(', '), card.bio || card.description];
  const text = facts.filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
  const about = text.length > 200 ? `${text.slice(0, 197).trimEnd()}…` : text || `${name} on Tavvy`;
  // A new look gets a new picture address, so apps do not keep showing the old one.
  const version = [...[card.fullName, card.title, card.company, card.city, card.profilePhotoUrl, card.gradientColor1, card.gradientColor2, card.ballotNumber].join('|')]
    .reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7).toString(36);
  return { title, about, url: `https://tavvy.com/${card.slug}`, image: `https://tavvy.com/api/og/${encodeURIComponent(card.slug)}?v=${version}` };
}

export default function CardShareHead({ card }: { card: CardData }) {
  const { title, about, url, image } = cardShareText(card);
  return <Head>
    <title>{`${title} | Tavvy`}</title>
    <meta name="title" content={title} key="title" />
    <meta name="description" content={about} key="description" />
    <link rel="canonical" href={url} key="canonical" />
    <meta property="og:type" content="profile" key="og:type" />
    <meta property="og:url" content={url} key="og:url" />
    <meta property="og:title" content={title} key="og:title" />
    <meta property="og:description" content={about} key="og:description" />
    <meta property="og:image" content={image} key="og:image" />
    <meta property="og:image:alt" content={title} key="og:image:alt" />
    <meta name="twitter:card" content="summary_large_image" key="twitter:card" />
    <meta name="twitter:url" content={url} key="twitter:url" />
    <meta name="twitter:title" content={title} key="twitter:title" />
    <meta name="twitter:description" content={about} key="twitter:description" />
    <meta name="twitter:image" content={image} key="twitter:image" />
  </Head>;
}
