import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
/**
 * eCard Hub Screen — /app/ecard
 * Shows existing cards or prompts to create one.
 * FAB navigates to /app/ecard/new (creation wizard).
 * Card actions: Edit → /app/ecard/[cardId]/edit, Stats → /app/ecard/[cardId]/stats
 *
 * Every action is visible: Share, Edit, and a sheet with the rest.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import AppLayout from '../../../components/AppLayout';
import { getUserCards, deleteCard, publishCard, duplicateCard, CardData } from '../../../lib/ecard';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoAdd, IoBarChartOutline, IoClose, IoCopyOutline, IoCreateOutline, IoEllipsisHorizontal, IoEyeOutline, IoSearch, IoShareOutline, IoTrash, IoTrashOutline } from 'react-icons/io5';
import BottomSheet from '../../../components/ecard/shared/BottomSheet';
import ShareCardSheet from '../../../components/ecard/ShareCardSheet';
import { ecardDesignRequiresPro } from '../../../lib/ecard/designAccess';
import { hasProExtras } from '../../../lib/ecard/premiumContent';
import { useECardPlan } from '../../../hooks/useECardPlan';

const ACCENT = '#6C2496';



export default function ECardHubScreen() {
  const copy = useReleaseCopy();
  const router = useRouter();
  const { locale } = router;
  const { isDark } = useThemeContext();
  const { user, loading: authLoading } = useAuth();

  const [cards, setCards] = useState<CardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModalCard, setDeleteModalCard] = useState<CardData | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Context menu
  const [menuCard, setMenuCard] = useState<CardData | null>(null);
  const [shareCard, setShareCard] = useState<CardData | null>(null);
  const [actionError, setActionError] = useState(''), [publishing, setPublishing] = useState(false);
  const plan = useECardPlan();

  const fetchCards = useCallback(async () => {
    if (authLoading) return;
    if (!user) { setCards([]); setLoading(false); return; }
    try {
      const data = await getUserCards(user.id, { throwOnError: true });
      setCards(data);
    } catch (err) {
      console.error('Error fetching cards:', err);
      setActionError(copy('Your cards could not load. Check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading]);

  useEffect(() => { fetchCards(); }, [fetchCards]);

  // Filter cards by search query
  const filteredCards = useMemo(() => {
    if (!searchQuery.trim()) return cards;
    const q = searchQuery.toLowerCase().trim();
    return cards.filter(
      (c) =>
        (c.full_name || '').toLowerCase().includes(q) ||
        (c.title || '').toLowerCase().includes(q) ||
        (c.is_published ? `live published ${copy('Live').toLowerCase()}` : `draft ${copy('Draft').toLowerCase()}`).includes(q)
    );
  }, [cards, searchQuery, copy]);

  const handleEditCard = (card: CardData) => {
    router.push(`/app/ecard/${card.id}/edit`, undefined, { locale });
  };

  const handleFabClick = () => {
    router.push('/app/ecard/new', undefined, { locale });
  };

  // Same rule as the editor: a card using Pro parts is published from there, where the plan is explained.
  const publishFromHub = async (card: CardData) => {
    if (publishing) return;
    if (plan.loading || plan.error || (!plan.isPro && (ecardDesignRequiresPro(card) || hasProExtras(card)))) { setShareCard(null); handleEditCard(card); return; }
    setPublishing(true);
    try {
      if (!await publishCard(card.id, card.slug || card.id)) throw new Error();
      const live = { ...card, is_published: true };
      setCards(all => all.map(item => item.id === card.id ? live : item)); setShareCard(live);
    } catch { setShareCard(null); setActionError(copy('Your card could not be published. Please try again.')); }
    finally { setPublishing(false); }
  };

  const handleViewCard = (card: CardData) => {
    router.push(`/app/ecard/${card.id}/preview`, undefined, { locale });
  };

  const handleDeleteCard = async () => {
    if (!deleteModalCard) return;
    setDeleting(true);
    try {
      const success = await deleteCard(deleteModalCard.id);
      if (success) {
        setCards(prev => prev.filter(c => c.id !== deleteModalCard.id));
        setDeleteModalCard(null);
      } else {
        setActionError(copy('Failed to delete card.'));
      }
    } catch (err) {
      console.error('Error deleting card:', err);
      setActionError(copy('Failed to delete card.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicateCard = async (card: CardData) => {
    if (!user || duplicating) return;
    setDuplicating(card.id);
    try {
      const newCard = await duplicateCard(card.id, user.id);
      if (newCard) {
        setCards(prev => [newCard, ...prev]);
        router.push(`/app/ecard/${newCard.id}/edit`, undefined, { locale });
      } else {
        setActionError(copy('Failed to duplicate card.'));
      }
    } catch (err) {
      console.error('Error duplicating card:', err);
      setActionError(copy('Failed to duplicate card.'));
    } finally {
      setDuplicating(null);
    }
  };

  const bg = isDark ? '#111018' : '#F6F5F8';
  const cardBg = isDark ? '#1D1A26' : '#FFFFFF';
  const textPrimary = isDark ? '#FFFFFF' : '#111111';
  const textSecondary = isDark ? '#b8b1c3' : '#5f6673';
  const border = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  // ── Loading ──
  if (loading) {
    return (
      <>
        <Head><title>{copy('My eCards')} | TavvY</title></Head>
        <AppLayout>
          <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
            <div style={{ width: 36, height: 36, border: `3px solid ${border}`, borderTopColor: ACCENT, borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            <style jsx>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </AppLayout>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>{copy('My eCards')} | TavvY</title>
        <meta name="description" content="Manage your digital business cards" />
      </Head>

      <AppLayout hideTabBar={false}>
        <div style={{ minHeight: '100vh', backgroundColor: bg, paddingBottom: 110, ...({ '--text': textPrimary, '--muted': textSecondary, '--panel': cardBg, '--soft': isDark ? '#2b2636' : '#f3f2f6', '--tint': isDark ? '#3a2650' : '#f1e6f8', '--accent': isDark ? '#d9b3f5' : '#6c2496' } as React.CSSProperties) }}>

          {/* ── Header ── */}
          <header className="hub-head">
            <h1>{copy('My eCards')}</h1>
            <button type="button" className="new" onClick={handleFabClick}><IoAdd size={21} aria-hidden="true"/>{copy('New card')}</button>
          </header>
          {actionError && <p role="alert" className="hub-error">{actionError} {!cards.length && <button type="button" onClick={() => { setActionError(''); setLoading(true); void fetchCards(); }}>{copy('Try again')}</button>}</p>}

          {/* ── Search Bar ── */}
          {cards.length > 5 && (
            <div style={{ padding: '0 20px 12px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 12,
                background: isDark ? 'rgba(255,255,255,0.06)' : '#F3F4F6',
                border: `1px solid ${searchQuery ? ACCENT : border}`,
                transition: 'border-color 0.2s',
              }}>
                <IoSearch size={18} color={textSecondary} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={copy('Search cards...')}
                  style={{
                    flex: 1,
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontSize: 15,
                    color: textPrimary,
                  }}
                />
                {searchQuery && (
                  <button
                    aria-label={copy('Clear search')} onClick={() => setSearchQuery('')}
                    style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', display: 'flex' }}
                  >
                    <IoClose size={16} color={textSecondary} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Cards List ── */}
          {filteredCards.length > 0 ? (
            <div className="hub-list">
              {filteredCards.map(card => {
                const name = card.full_name || copy('Untitled Card');
                return <article key={card.id} className="hub-card">
                  <button type="button" className="face" onClick={() => handleEditCard(card)} aria-label={`${copy('Edit')} ${name}`}>
                    <span className="photo" style={{ background: `linear-gradient(135deg, ${card.gradient_color_1 || '#667eea'}, ${card.gradient_color_2 || '#764ba2'})` }}>
                      {card.profile_photo_url ? <img src={card.profile_photo_url} alt=""/> : name[0].toUpperCase()}
                    </span>
                    <span className="who"><strong>{name}</strong>{(card.title || card.company) && <span>{[card.title, card.company].filter(Boolean).join(' · ')}</span>}
                      <em className={card.is_published ? 'live' : ''}>{card.is_published ? `${copy('Live')} · ${copy('{{count}} views').replace('{{count}}', String(card.view_count || 0))}` : copy('Private draft')}</em></span>
                  </button>
                  <div className="acts">
                    <button type="button" className="share" onClick={() => setShareCard(card)}><IoShareOutline size={19} aria-hidden="true"/>{copy('Share')}</button>
                    <button type="button" onClick={() => handleEditCard(card)}><IoCreateOutline size={19} aria-hidden="true"/>{copy('Edit')}</button>
                    <button type="button" className="dots" aria-label={`${copy('More for')} ${name}`} onClick={() => setMenuCard(card)}><IoEllipsisHorizontal size={21} aria-hidden="true"/></button>
                  </div>
                </article>;
              })}
            </div>
          ) : cards.length > 0 && filteredCards.length === 0 ? (
            /* ── No search results ── */
            <div style={{ textAlign: 'center', padding: '60px 40px' }}>
              <IoSearch size={36} color={textSecondary} />
              <p style={{ fontSize: 15, color: textSecondary, marginTop: 12 }}>
                {copy('No cards match')} &ldquo;{searchQuery}&rdquo;
              </p>
            </div>
          ) : (
            /* ── Empty State ── */
            <div className="hub-empty" hidden={!!actionError}>
              <img src="/images/ecard-examples/emma-rodriguez.png" alt=""/>
              <h2>{copy('One card, everything about you')}</h2>
              <p>{copy('Your contact, links and photos on one page. Share it with a tap or a QR code.')}</p>
              <button type="button" onClick={handleFabClick}>{copy('Create my card')}</button>
            </div>
          )}
        </div>

        {menuCard && <BottomSheet title={menuCard.full_name || copy('Untitled Card')} onClose={() => setMenuCard(null)} isDark={isDark}>
          <div className="hub-menu">{([
            ['Preview', IoEyeOutline, () => handleViewCard(menuCard)],
            ['Visits and messages', IoBarChartOutline, () => router.push(`/app/ecard/${menuCard.id}/stats`, undefined, { locale })],
            ['Make a copy', IoCopyOutline, () => handleDuplicateCard(menuCard)],
            ['Delete', IoTrashOutline, () => setDeleteModalCard(menuCard)],
          ] as [string, typeof IoEyeOutline, () => unknown][]).map(([label, Icon, action]) => <button type="button" key={label} className={label === 'Delete' ? 'danger' : ''} onClick={() => { setMenuCard(null); void action(); }}><Icon size={22} aria-hidden="true"/>{copy(label)}</button>)}</div>
        </BottomSheet>}
        {shareCard && <ShareCardSheet card={shareCard} isDark={isDark} onClose={() => setShareCard(null)} publishing={publishing} onPublish={() => void publishFromHub(shareCard)}/>}
        {duplicating && <p role="status" className="hub-busy">{copy('Making a copy…')}</p>}

        {/* ── Delete Confirmation Modal ── */}
        {deleteModalCard && (
          <div
            onClick={() => !deleting && setDeleteModalCard(null)}
            style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(0,0,0,0.5)', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              zIndex: 9999, padding: 20,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%', maxWidth: 360, borderRadius: 20,
                padding: '28px 24px 24px', backgroundColor: cardBg,
                position: 'relative', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              }}
            >
              <button
                onClick={() => !deleting && setDeleteModalCard(null)}
                style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', padding: 6, cursor: 'pointer', borderRadius: 8 }}
              >
                <IoClose size={20} color={textSecondary} />
              </button>
              <div style={{
                width: 56, height: 56, borderRadius: 28,
                background: 'rgba(239,68,68,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 16px',
              }}>
                <IoTrash size={28} color="#EF4444" />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px', textAlign: 'center', color: textPrimary }}>{copy("Delete Card?")}</h3>
              <p style={{ fontSize: 14, lineHeight: 1.5, margin: '0 0 24px', textAlign: 'center', color: textSecondary }}>
                {copy("This will permanently remove")} <strong>&ldquo;{deleteModalCard.full_name || copy('Untitled Card')}&rdquo;</strong> {copy("and all its data. This cannot be undone.")}
              </p>
              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  onClick={() => setDeleteModalCard(null)}
                  disabled={deleting}
                  style={{
                    flex: 1, padding: '12px 16px', border: 'none', borderRadius: 12,
                    fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    background: isDark ? '#250E45' : '#F1F5F9', color: textPrimary,
                  }}
                >
                  {copy("Cancel")}
                </button>
                <button
                  onClick={handleDeleteCard}
                  disabled={deleting}
                  style={{
                    flex: 1, padding: '12px 16px', border: 'none', borderRadius: 12,
                    fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    background: '#EF4444', color: '#fff',
                    opacity: deleting ? 0.6 : 1,
                  }}
                >
                  {copy(deleting ? 'Deleting...' : 'Delete')}
                </button>
              </div>
            </div>
          </div>
        )}

        <style jsx>{`
          .hub-head{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:760px;margin:0 auto;padding:max(20px,env(safe-area-inset-top)) 20px 18px}.hub-head h1{margin:0;font-size:29px;letter-spacing:-.03em;color:var(--text)}
          .new{display:flex;align-items:center;gap:6px;min-height:46px;padding:0 18px 0 14px;border:0;border-radius:23px;background:#6c2496;color:#fff;font:inherit;font-size:16px;font-weight:650;cursor:pointer}
          .hub-list{display:grid;gap:14px;max-width:760px;margin:0 auto;padding:0 20px}.hub-card{border-radius:24px;background:var(--panel);box-shadow:0 1px 2px rgba(20,12,30,.05),0 6px 20px rgba(20,12,30,.05)}
          .face{display:flex;align-items:center;gap:16px;width:100%;padding:18px 18px 14px;border:0;background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer}.photo{display:flex;align-items:center;justify-content:center;flex:none;width:68px;height:68px;overflow:hidden;border-radius:22px;color:#fff;font-size:27px;font-weight:700}.photo img{width:100%;height:100%;object-fit:cover}
          .who{display:grid;gap:3px;min-width:0}.who strong{font-size:18px;letter-spacing:-.01em;overflow-wrap:anywhere}.who span{font-size:15px;line-height:1.35;color:var(--muted)}.who em{font-style:normal;font-size:14px;color:var(--muted)}.who em.live::before{content:'';display:inline-block;width:8px;height:8px;margin-right:7px;border-radius:4px;background:#1f9d55}
          .acts{display:flex;gap:8px;padding:0 14px 14px}.acts button{display:flex;align-items:center;justify-content:center;gap:7px;flex:1;min-height:46px;border:0;border-radius:14px;background:var(--soft);color:var(--text);font:inherit;font-size:15.5px;font-weight:600;cursor:pointer}.acts .share{background:var(--tint);color:var(--accent)}.acts .dots{flex:0 0 50px}
          .hub-empty{max-width:380px;margin:0 auto;padding:40px 24px;text-align:center;color:var(--text)}.hub-empty img{width:112px;height:112px;border-radius:36px;object-fit:cover}.hub-empty h2{margin:22px 0 10px;font-size:25px;line-height:1.2;letter-spacing:-.025em}.hub-empty p{margin:0 0 24px;font-size:16px;line-height:1.5;color:var(--muted)}.hub-empty button{width:100%;min-height:54px;border:0;border-radius:16px;background:#6c2496;color:#fff;font:inherit;font-size:17px;font-weight:650;cursor:pointer}
          .hub-menu{display:grid;gap:4px;margin:0 -6px}.hub-menu button{display:flex;align-items:center;gap:14px;min-height:54px;padding:0 10px;border:0;border-radius:14px;background:none;color:inherit;font:inherit;font-size:17px;text-align:left;cursor:pointer}.hub-menu button:hover{background:rgba(125,115,140,.12)}.hub-menu .danger{color:${isDark ? '#fca5a5' : '#b42318'}}
          .hub-error{max-width:720px;margin:0 auto 14px;padding:0 20px;color:${isDark ? '#fca5a5' : '#b42318'};font-size:15px}.hub-error button{min-height:44px;padding:0 6px;border:0;background:none;color:inherit;font:inherit;font-weight:650;text-decoration:underline;cursor:pointer}.hub-busy{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);z-index:50;margin:0;padding:12px 20px;border-radius:22px;background:#211e29;color:#fff;font-size:15px}
          @keyframes spin { to { transform: rotate(360deg); } }
          @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
          @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
          @keyframes hubCardFadeIn {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes ctxMenuIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
        `}</style>
      </AppLayout>
    </>
  );
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'en', ['common'])),
  },
});
