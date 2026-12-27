import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
/**
 * LinksSection -- Manage link items with a platform picker and no plan-based count limit.
 */

import React, { useState } from 'react';
import { IoLink, IoAdd, IoClose } from 'react-icons/io5';
import { useEditor } from '../../../../lib/ecard/EditorContext';
import EditorSection from '../shared/EditorSection';
import LinkEditor from '../shared/LinkEditor';
import { readPastedLink } from '../../../../lib/ecard/pastedLink';
import PlatformPicker, { SOCIAL_PLATFORMS } from '../shared/PlatformPicker';

interface LinksSectionProps {
  isDark: boolean;
  isPro: boolean;
}

export default function LinksSection({ isDark, isPro }: LinksSectionProps) {
  const copy = useReleaseCopy();
  const { state, dispatch } = useEditor();
  const links = state.links;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pasted, setPasted] = useState(''), [pasteError, setPasteError] = useState(false);

  const textSecondary = isDark ? '#94A3B8' : '#6B7280';
  const borderColor = isDark ? '#334155' : '#E5E7EB';

  const activeCount = links.filter(link => link.is_active !== false && link.is_active !== null).length;

  const handleAddLink = (platformId: string) => {

    const newLink = {
      id: crypto.randomUUID(),
      platform: platformId,
      title: '',
      url: '',
      sort_order: links.length,
      is_active: true,
    };

    dispatch({ type: 'ADD_LINK', link: newLink });
    setPickerOpen(false);
  };

  const addPasted = () => {
    const link = readPastedLink(pasted);
    if (!link) { setPasteError(!!pasted.trim()); return; }
    dispatch({ type: 'ADD_LINK', link: { id: crypto.randomUUID(), platform: link.platform, title: copy(link.title), url: link.url, value: link.url, sort_order: links.length, is_active: true } as any });
    setPasted(''); setPasteError(false);
  };

  const handleUpdateTitle = (id: string, title: string) => {
    dispatch({ type: 'UPDATE_LINK', id, updates: { title } });
  };

  const handleUpdateUrl = (id: string, url: string) => {
    dispatch({ type: 'UPDATE_LINK', id, updates: { url, value: url } });
  };

  const handleRemoveLink = (id: string) => {
    dispatch({ type: 'REMOVE_LINK', id });
  };

  return (
    <EditorSection
      id={"links"}
      title={copy("Links & actions")}
      icon={<IoLink size={20} />}
      defaultOpen={true}
      isDark={isDark}
    >
      {/* Paste anything: the type, icon and title are filled in automatically. */}
      <form onSubmit={event => { event.preventDefault(); addPasted(); }} style={{ display: 'flex', gap: 8, marginBottom: pasteError ? 6 : 16 }}>
        <input aria-label={copy('Paste a link, email or phone number')} value={pasted} onChange={event => { setPasted(event.target.value); setPasteError(false); }} placeholder={copy('Paste a link, email or phone number')} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          style={{ flex: 1, minWidth: 0, minHeight: 48, boxSizing: 'border-box', padding: '10px 14px', border: `1px solid ${pasteError ? '#B42318' : borderColor}`, borderRadius: 12, fontSize: 16, background: isDark ? '#1E293B' : '#fff', color: isDark ? '#fff' : '#202124' }} />
        <button type="submit" disabled={!pasted.trim()} className="primary" style={{ minHeight: 48, padding: '0 18px', border: 0, borderRadius: 12, background: '#6C2496', color: '#fff', fontSize: 15, fontWeight: 650, opacity: pasted.trim() ? 1 : .45, cursor: 'pointer' }}>{copy('Add')}</button>
      </form>
      {pasteError && <p role="alert" style={{ fontSize: 13, color: isDark ? '#FCA5A5' : '#B42318', margin: '0 0 14px' }}>{copy('That does not look like a link. Try something like example.com.')}</p>}

      {/* Link List */}
      {links.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {links.map((link, index) => (
            <LinkEditor
              key={link.id}
              link={link}
              onUpdateTitle={(title) => handleUpdateTitle(link.id, title)}
              onUpdateUrl={(url) => handleUpdateUrl(link.id, url)}
              onRemove={() => handleRemoveLink(link.id)}
              onMoveUp={index > 0 ? () => dispatch({ type: 'REORDER_LINKS', fromIndex: index, toIndex: index - 1 }) : undefined}
              onMoveDown={index < links.length - 1 ? () => dispatch({ type: 'REORDER_LINKS', fromIndex: index, toIndex: index + 1 }) : undefined}
              isDark={isDark}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {links.length === 0 && !pickerOpen && (
        <p style={{ fontSize: 13, color: textSecondary, marginBottom: 16, textAlign: 'center' }}>
          {copy('Your website, booking page, menu, shop — anything you want people to open.')}
        </p>
      )}

      {links.length > activeCount && <p style={{ fontSize: 13, color: textSecondary, margin: '0 0 12px' }}>{copy('{{count}} hidden').replace('{{count}}', String(links.length - activeCount))}</p>}

      {/* Add button / Picker */}
      {(
        <>
          {!pickerOpen ? (
            <button
              onClick={() => setPickerOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '10px 16px',
                border: `1px dashed ${borderColor}`,
                borderRadius: 10,
                background: "none",
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 500,
                color: isDark ? '#D1A1F1' : '#6C2496',
                minHeight: 44,
                width: '100%',
                justifyContent: 'center',
              }}
            >
              <IoAdd size={18} />
              {copy('Choose from a list')}</button>
          ) : (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 500, color: textSecondary }}>
                  {copy('Choose a platform')}
                </span>
                <button
                  aria-label="Close platform picker"
                  onClick={() => setPickerOpen(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: 'pointer',
                    padding: 4,
                  }}
                >
                  <IoClose size={18} color={textSecondary} />
                </button>
              </div>
              <PlatformPicker
                platforms={SOCIAL_PLATFORMS}
                onSelect={handleAddLink}
                isDark={isDark}
              />
            </div>
          )}
        </>
      )}
    </EditorSection>
  );
}
