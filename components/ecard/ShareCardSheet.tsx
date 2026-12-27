/** Everything for handing a card to someone: scan it, send it, copy it or print it. */
import React, { useEffect, useRef, useState } from 'react';
import { IoChatbubbleOutline, IoCheckmark, IoCopyOutline, IoDownloadOutline, IoLogoWhatsapp, IoMailOutline, IoShareOutline } from 'react-icons/io5';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { cardAddress, shareTargets } from '../../lib/ecard/shareLinks';
import BottomSheet from './shared/BottomSheet';
import StyledQRCode, { downloadQRCode, QR_STYLE_PRESETS } from './StyledQRCode';

// The plain code scans best, so it comes first. The rest are for print and signs.
const LOOKS = [{ id: 'plain', name: 'Plain', config: { dotStyle: 'rounded', cornerSquareStyle: 'extra-rounded', cornerDotStyle: 'dot', dotColor: '#000000', cornerColor: '#000000', backgroundColor: '#FFFFFF' } }, ...QR_STYLE_PRESETS.filter(look => look.id !== 'rounded')] as typeof QR_STYLE_PRESETS;

interface Props {
  card: { id?: string; slug?: string | null; full_name?: string | null; is_published?: boolean };
  title?: string; isDark?: boolean; onClose: () => void;
  onPublish?: () => void; publishing?: boolean;
}
export default function ShareCardSheet({ card, title, isDark, onClose, onPublish, publishing }: Props) {
  const copy = useReleaseCopy();
  const url = cardAddress(card), code = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false), [failed, setFailed] = useState(''), [canShare, setCanShare] = useState(false);
  const [look, setLook] = useState(LOOKS[0]), [styling, setStyling] = useState(false);
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && !!navigator.share); }, []);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(timer); }, [copied]);
  const copyLink = async () => { try { await navigator.clipboard.writeText(url); setFailed(''); setCopied(true); } catch { setFailed('The link could not be copied. Press and hold the address to copy it.'); } };
  const send = async () => { try { await navigator.share({ title: card.full_name || 'Tavvy', url }); } catch (error) { if ((error as Error).name !== 'AbortError') setFailed('Sharing was unavailable. You can copy the card link.'); } };
  const save = async () => { try { if (code.current) await downloadQRCode(code.current, `${card.slug || 'tavvy-card'}-qr`); } catch { setFailed('The QR code could not be saved. Please try again.'); } };
  const targets = shareTargets(url, copy('Here is my card:'));
  const live = card.is_published === true;
  return <BottomSheet title={title || copy('Share your card')} onClose={onClose} isDark={isDark}>
    {!live ? <div className="share-draft"><p>{copy('Your card is still private. Publish it and your link and QR code start working right away.')}</p>
      {onPublish && <button type="button" className="main" onClick={onPublish} disabled={publishing}>{publishing ? copy('Publishing…') : copy('Publish and share')}</button>}</div>
    : <><div className="share-code" ref={code} style={{ background: look.config.backgroundColor }}><StyledQRCode key={look.id} url={url} style={{ size: 212, cornerColor: look.config.dotColor, ...look.config }}/></div>
      <p className="share-address">{url.replace('https://', '')}</p>
      {styling ? <div className="share-looks" role="group" aria-label={copy('QR style')}>{LOOKS.map(item => <button key={item.id} type="button" aria-pressed={item.id === look.id} aria-label={copy(item.name)} onClick={() => setLook(item)} style={{ background: item.config.backgroundColor }}><i style={{ background: item.config.dotColor, borderRadius: item.config.dotStyle === 'square' ? 3 : item.config.dotStyle === 'dots' ? 12 : 7 }}/></button>)}</div> : <button type="button" className="share-restyle" onClick={() => setStyling(true)}>{copy('Change QR style')}</button>}
      <button type="button" className="main" onClick={() => void (canShare ? send() : copyLink())}>{canShare ? <IoShareOutline size={21} aria-hidden="true"/> : copied ? <IoCheckmark size={21} aria-hidden="true"/> : <IoCopyOutline size={20} aria-hidden="true"/>}{canShare ? copy('Share') : copied ? copy('Copied') : copy('Copy link')}</button>
      <div className="share-ways">
        {canShare && <button type="button" onClick={() => void copyLink()}><span>{copied ? <IoCheckmark size={22} aria-hidden="true"/> : <IoCopyOutline size={21} aria-hidden="true"/>}</span>{copied ? copy('Copied') : copy('Copy link')}</button>}
        <a href={targets.sms}><span><IoChatbubbleOutline size={21} aria-hidden="true"/></span>{copy('Text')}</a>
        <a href={targets.whatsapp} target="_blank" rel="noopener noreferrer"><span><IoLogoWhatsapp size={22} aria-hidden="true"/></span>WhatsApp</a>
        <a href={targets.email}><span><IoMailOutline size={22} aria-hidden="true"/></span>{copy('Email')}</a>
        <button type="button" onClick={() => void save()}><span><IoDownloadOutline size={22} aria-hidden="true"/></span>{copy('Save QR')}</button>
      </div></>}
    <p role="status" className="share-status">{failed ? copy(failed) : ''}</p>
    <style jsx>{`
      .share-code{display:flex;justify-content:center;width:max-content;margin:2px auto 12px;padding:14px;background:#fff;border-radius:24px;box-shadow:0 1px 2px rgba(20,12,30,.08),0 10px 30px rgba(20,12,30,.1)}
      .share-restyle{display:block;margin:0 auto 10px;min-height:44px;padding:0 14px;border:0;background:none;color:var(--sheet-muted);font:inherit;font-size:15px;cursor:pointer}.share-looks{display:flex;justify-content:center;gap:8px;margin:4px 0 18px}.share-looks button{display:flex;align-items:center;justify-content:center;width:40px;height:44px;padding:0;border:1px solid rgba(125,115,140,.35);border-radius:13px;cursor:pointer}.share-looks button[aria-pressed=true]{outline:2.5px solid #8d48b8;outline-offset:2px}.share-looks i{width:20px;height:20px}
      .share-address{margin:0 0 2px;text-align:center;font-size:16px;font-weight:600;overflow-wrap:anywhere;user-select:all}
      .main{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;border:0;border-radius:16px;background:#6c2496;color:#fff;font:inherit;font-size:17px;font-weight:650;cursor:pointer}.main:disabled{opacity:.6}
      .share-ways{display:flex;justify-content:space-between;gap:4px;margin-top:18px}
      .share-ways>*{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:7px;padding:0;border:0;background:none;color:var(--sheet-text);font:inherit;font-size:12.5px;line-height:1.25;text-align:center;text-decoration:none;cursor:pointer}
      .share-ways span{display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:18px;background:var(--sheet-soft)}
      .share-draft p{margin:0 0 18px;font-size:16px;line-height:1.5;color:var(--sheet-muted)}.share-status{margin:0;font-size:14px;color:var(--sheet-muted);text-align:center}.share-status:not(:empty){margin-top:14px}
    `}</style>
  </BottomSheet>;
}
