/** On the page of a restaurant, shop or show on a ship: which ship it is on. */
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoChevronBack } from 'react-icons/io5';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CruiseVenueContext, cruiseVenueShipHref } from '../../lib/cruises/venueContext';

export default function CruiseVenueInfo({ context }: { context: CruiseVenueContext }) {
  const { locale } = useRouter(), { isDark } = useThemeContext(), copy = useReleaseCopy();
  return <section className="onboard-context" aria-label={copy('Onboard place information')}>
    <Link href={cruiseVenueShipHref(context)} locale={locale}><IoChevronBack size={18} aria-hidden="true" />{context.ship_name}</Link>
    <p>{[context.operator_name, context.deck_label, context.included === null ? '' : copy(context.included ? 'Included' : 'Additional charge')].filter(Boolean).join(' · ')}</p>
    {context.availability_note && <p>{context.availability_note}</p>}
    <p className="quiet">{copy('These reviews describe this place on board. Whole-ship reviews are on the ship page.')}</p>
    {context.official_url && <a href={context.official_url} target="_blank" rel="noopener noreferrer">{copy('Official ship website ↗')}</a>}
    <style jsx global>{`.onboard-context{margin:18px 0;padding:10px 18px;border-radius:20px;background:${isDark ? '#1d1a26' : '#f6f4f9'};font-size:16px;line-height:1.45}.onboard-context p{margin:4px 0 8px}.onboard-context a{display:flex;align-items:center;gap:6px;min-height:44px;color:${isDark ? '#d9a8f5' : '#6c2496'};font-size:17px;font-weight:700;text-decoration:none}.onboard-context a:focus-visible{outline:3px solid currentColor;outline-offset:2px}.onboard-context .quiet{font-size:15px;opacity:.8}`}</style>
  </section>;
}
