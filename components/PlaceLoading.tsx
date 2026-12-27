import type { PlaceShareMetadata } from '../lib/placeShareMetadata';
import { useThemeContext } from '../contexts/ThemeContext';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

/** The place's name and photo are already known, so show them straight away while reviews load. */
export default function PlaceLoading({ place }: { place: PlaceShareMetadata | null }) {
  const { theme, isDark } = useThemeContext(), copy = useReleaseCopy();
  return <main className="wait" aria-busy="true">
    <div className="photo">{place?.photoUrl && <img src={place.photoUrl} alt="" />}</div>
    <div className="body">
      {place && <><h1>{place.name}</h1><p>{[place.subcategory || place.category, place.location].filter(Boolean).join(' · ')}</p></>}
      <span role="status" className="sr">{copy('Loading recent reviews…')}</span>
      <i style={{ width: '100%', height: 96 }} /><i style={{ width: '100%', height: 96 }} /><i style={{ width: '62%', height: 22 }} />
    </div>
    <style jsx>{`
      .wait{max-width:480px;margin:0 auto;min-height:100vh;background:${theme.background};color:${theme.text};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
      .photo{height:33vh;min-height:232px;background:${isDark ? '#241F30' : '#ECE9F1'}}.photo img{width:100%;height:100%;object-fit:cover;display:block}
      .body{padding:18px}h1{font-size:27px;line-height:1.15;letter-spacing:-.02em;margin:0 0 6px}p{margin:0 0 22px;font-size:16px;opacity:.72}
      i{display:block;border-radius:18px;margin-bottom:12px;background:${isDark ? '#241F30' : '#F1EEF5'};animation:wait 1.4s ease-in-out infinite alternate}@keyframes wait{to{opacity:.45}}
      .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      @media(prefers-reduced-motion:reduce){i{animation:none}}
    `}</style>
  </main>;
}
