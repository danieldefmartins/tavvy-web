import React from 'react';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { GUEST_MENUS, MENU_STYLES, menuAppearance, menuSettings } from '../lib/menuAppearance';
type Value = { style: string | null; photo_gallery_enabled?: boolean | null };
/** Verified owners only: the menu editor checks the claim and the database checks it again on save. */
export default function MenuAppearanceSettings({ value, onChange }: { value: Value; onChange: (next: { style: string; photo_gallery_enabled: boolean }) => void }) {
  const now = menuAppearance(value), copy = useReleaseCopy();
  const change = (next: Partial<Parameters<typeof menuSettings>[0]>) => onChange(menuSettings({ guestMenus: now.guestMenus, textStyle: now.textStyle, opensFirst: now.entryView, ...next }));
  return <div id="appearance" className="appearance-settings">
    <fieldset><legend>{copy('Which menus do guests see?')}</legend>
      <p>{copy('Your dishes make both menus. As the verified owner, you can keep only one.')}</p>
      <div className="appearance-options">{GUEST_MENUS.map(option => <label key={option.value} className={`appearance-option ${now.guestMenus === option.value ? 'selected' : ''}`}>
        <input type="radio" name="guest-menus" value={option.value} checked={now.guestMenus === option.value} onChange={() => change({ guestMenus: option.value })} />
        <strong>{copy(option.label)}</strong><span>{copy(option.description)}</span></label>)}</div>
      {now.galleryEnabled && <p>{copy('Dishes without your own photo show a picture marked “Illustration”.')}</p>}
    </fieldset>
    {now.guestMenus === 'both' && <fieldset><legend>{copy('Which one opens first?')}</legend>
      <div className="appearance-options">{([['photos', 'Photos'], ['list', 'Text']] as const).map(([key, label]) => <label key={key} className={`appearance-option ${now.entryView === key ? 'selected' : ''}`}>
        <input type="radio" name="opens-first" value={key} checked={now.entryView === key} onChange={() => change({ opensFirst: key })} /><strong>{copy(label)}</strong></label>)}</div>
    </fieldset>}
    {now.textEnabled && now.entryView === 'list' && <fieldset><legend>{copy('Text menu design')}</legend>
      <div className="appearance-options">{MENU_STYLES.map(option => <label key={option.value} className={`appearance-option ${now.textStyle === option.value ? 'selected' : ''}`}>
        <input type="radio" name="menu-style" value={option.value} checked={now.textStyle === option.value} onChange={() => change({ textStyle: option.value })} />
        <span className={`appearance-preview ${option.value}`} aria-hidden="true"><b>{copy('At our table')}</b><span>{copy('Fresh pasta')}</span><small>{copy('Tomato, basil, parmesan')} · 24</small></span>
        <strong>{copy(option.label)}</strong><span>{copy(option.description)}</span></label>)}</div>
    </fieldset>}
    <style jsx>{`
      .appearance-settings{margin:16px 0;color:var(--text,#28251f)}fieldset{border:0;padding:0;margin:0 0 24px;min-width:0}legend{font-weight:700;font-size:17px;margin-bottom:8px}
      p{font-size:15px;line-height:1.5;color:var(--muted,var(--text-secondary,#635d53));margin:0 0 12px}.appearance-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
      .appearance-option{display:flex;flex-direction:column;gap:6px;margin:0;padding:16px;border:2px solid transparent;border-radius:18px;background:var(--panel,#fff);font-size:15px;font-weight:400;line-height:1.4;cursor:pointer}.appearance-option strong{font-size:17px;font-weight:600}
      .appearance-option.selected{border-color:var(--link,#6c2496)}.appearance-option:focus-within{outline:3px solid var(--link,#6c2496);outline-offset:2px}input{width:22px;height:22px;accent-color:var(--accent,#6c2496)}
      .appearance-preview{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:12px;background:#fff;color:#28251f;border:1px solid #ded7ca}.appearance-preview small{font-size:15px}.appearance-preview.elegant_ivory{background:#f7f3ea;font-family:Georgia,serif}
    `}</style>
  </div>;
}
