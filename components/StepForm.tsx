/** Shared look for short, one-thing-per-screen forms (ask a pro, add a place). */
import React from 'react';
import { IoChevronBack, IoClose } from 'react-icons/io5';
import { useThemeContext } from '../contexts/ThemeContext';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function StepForm({ step, of, onBack, onClose, children }: { step: number; of: number; onBack: () => void; onClose: () => void; children: React.ReactNode }) {
  const copy = useReleaseCopy(), { isDark } = useThemeContext();
  return <main className={`ask ${isDark ? 'dark' : ''}`}>
    {step > 0 && <header><button type="button" className="round" aria-label={copy('Back')} onClick={onBack}><IoChevronBack size={22} /></button><div className="steps" role="img" aria-label={`${step} / ${of}`}>{Array.from({ length: of }, (_, n) => <i key={n} className={n < step ? 'on' : ''} />)}</div><button type="button" className="round" aria-label={copy('Close')} onClick={onClose}><IoClose size={22} /></button></header>}
    {children}
    <style jsx global>{`
.ask{--bg:#f7f7fa;--panel:#fff;--text:#202124;--muted:#596170;--line:#e3dfe9;--accent:#6c2496;--link:#6c2496;--tint:#f1e6f8;min-height:100vh;background:var(--bg);color:var(--text);padding:calc(12px + env(safe-area-inset-top)) 20px calc(40px + env(safe-area-inset-bottom))}
.ask.dark{--bg:#111018;--panel:#1d1a26;--text:#f8fafc;--muted:#bcc5d3;--line:#383344;--accent:#8a3bb8;--link:#d9a8f5;--tint:#36204a}
.ask header,.ask section{max-width:600px;margin:0 auto}
.ask header{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px}
.ask .round{width:44px;height:44px;border:0;border-radius:50%;background:var(--panel);color:var(--text);display:grid;place-items:center;cursor:pointer}
.ask .steps{display:flex;gap:6px}
.ask .steps i{width:24px;height:5px;border-radius:3px;background:var(--line)}
.ask .steps i.on{background:var(--accent)}
.ask h1{font-size:30px;line-height:1.14;letter-spacing:-.03em;margin:0 0 20px;font-weight:700;outline:none;text-wrap:balance}
.ask h2{font-size:17px;font-weight:700;margin:24px 0 10px}
.ask .kicker{margin:0 0 6px;color:var(--muted);font-size:15px}
.ask .search{display:flex;align-items:center;gap:10px;background:var(--panel);border-radius:18px;padding:0 16px;margin-bottom:6px;color:var(--muted)}
.ask .search input{flex:1;min-width:0;border:0;background:none;color:var(--text);font:inherit;font-size:17px;min-height:52px;outline:none}
.ask .search:focus-within{box-shadow:0 0 0 2px var(--link)}
.ask .chips{display:flex;flex-wrap:wrap;gap:9px}
.ask .chip,.ask .ghost{min-height:44px;border:0;border-radius:22px;background:var(--panel)}
.ask .chip{padding:10px 17px;color:var(--text);font:inherit;font-size:16px;cursor:pointer}
.ask .chip.on{background:var(--accent);color:#fff}
.ask .list{display:grid;gap:9px;margin-bottom:18px}
.ask .list.tight{margin-top:9px}
.ask .row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:54px;padding:13px 18px;border:2px solid transparent;border-radius:18px;background:var(--panel);color:var(--text);font:inherit;font-size:17px;text-align:start;cursor:pointer}
.ask .group + .row{margin-top:26px}
.ask .row.on{border-color:var(--link)}
.ask .row span{display:flex;align-items:center;gap:8px}
.ask .field{display:block;box-sizing:border-box;width:100%;border:1.5px solid var(--line);border-radius:18px;background:var(--panel);color:var(--text);font:inherit;font-size:17px;padding:14px 16px;min-height:54px;resize:vertical}
.ask label{display:block;font-size:15px;font-weight:600;margin-bottom:16px}
.ask label .field{margin-top:7px;font-weight:400}
.ask label.search{font-weight:400}
.ask .switch{display:flex;align-items:center;gap:14px;width:100%;border:0;border-radius:18px;background:var(--panel);color:var(--text);padding:15px 18px;font:inherit;font-size:16px;text-align:start;cursor:pointer}
.ask .switch span{flex:1}
.ask .switch small{display:block;font-size:14px;line-height:1.4;color:var(--muted);margin-top:3px}
.ask .switch i{flex:none;width:50px;height:30px;border-radius:15px;background:var(--line);position:relative;transition:background .18s}
.ask .switch i::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:inset-inline-start .18s}
.ask .switch i.on{background:var(--accent)}
.ask .switch i.on::after{inset-inline-start:23px}
.ask .main{width:100%;min-height:54px;margin-top:20px;border:0;border-radius:17px;background:var(--accent);color:#fff;font:inherit;font-size:17px;font-weight:700;cursor:pointer}
.ask .main:disabled{opacity:.45;cursor:default}
.ask .text{border:0;background:none;color:var(--link);font:inherit;font-weight:700;min-height:44px;cursor:pointer}
.ask .skip{display:block;margin:6px auto 0;font-size:17px;padding:0 20px}
.ask .note{background:var(--panel);border-radius:16px;padding:13px 16px;font-size:16px;line-height:1.4;margin:16px 0 0}
.ask .hint{font-size:15px;color:var(--muted);margin:10px 2px 0}
.ask .center{text-align:center}
.ask .done{text-align:center;padding-top:18vh;max-width:420px}
.ask .done p{font-size:17px;line-height:1.5;color:var(--muted);margin:0 0 8px}
.ask .done h1{margin-bottom:10px}
.ask .tick{width:72px;height:72px;border-radius:50%;background:var(--tint);color:var(--link);display:inline-grid;place-items:center;margin-bottom:20px}
.ask button:focus-visible,.ask .field:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(prefers-reduced-motion:reduce){.ask .switch i,.ask .switch i::after{transition:none}
}
.ask .kind{display:flex;align-items:center;gap:14px;width:100%;min-height:72px;padding:12px 16px;border:0;border-radius:18px;background:var(--panel);color:var(--text);font:inherit;text-align:start;cursor:pointer}.ask .kind .sq{flex:none;width:46px;height:46px;border-radius:14px;background:var(--tint);color:var(--link);display:grid;place-items:center;overflow:hidden}.ask .kind .sq img{width:100%;height:100%;object-fit:cover}.ask .kind .tx{flex:1;min-width:0}.ask .kind b{display:block;font-size:17px;font-weight:600}.ask .kind small{display:block;font-size:15px;color:var(--muted);line-height:1.35;margin-top:2px}
.ask .chip{display:inline-flex;align-items:center;gap:8px}.ask .photos{display:flex;gap:10px;flex-wrap:wrap}.ask .shot,.ask .addshot{position:relative;width:92px;height:92px;border-radius:18px;overflow:hidden;margin:0}.ask .shot img{width:100%;height:100%;object-fit:cover}.ask .shot button{position:absolute;top:0;inset-inline-end:0;width:44px;height:44px;border:0;background:none;color:#fff;cursor:pointer;display:grid;place-items:center;filter:drop-shadow(0 1px 3px #000)}
.ask .addshot{display:grid;place-items:center;border:1.5px dashed var(--line);background:none;color:var(--link);cursor:pointer}.ask .addshot:focus-within{outline:3px solid var(--link)}.ask .addshot input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
.ask details{margin-top:22px}.ask summary{min-height:44px;display:flex;align-items:center;font-size:16px;font-weight:600;color:var(--link);cursor:pointer;list-style:none}.ask summary::-webkit-details-marker{display:none}.ask details[open] summary{margin-bottom:8px}
.ask .stops,.ask .route{list-style:none;padding:0;margin:0 0 12px;display:grid;gap:9px}.ask .stops li{background:var(--panel);border-radius:18px;padding:8px 8px 8px 16px}.ask .stops li>div{display:flex;align-items:center}.ask .stops b,.ask .route b{flex:none;width:28px;height:28px;border-radius:50%;background:var(--tint);color:var(--link);display:grid;place-items:center;font-size:15px;margin-inline-end:12px}.ask .stops span{flex:1;font-size:17px;font-weight:600;min-width:0;overflow-wrap:anywhere}.ask .stops .tool{width:40px;height:44px;border:0;background:none;color:var(--muted);cursor:pointer;display:grid;place-items:center}.ask .stops .tool:disabled{opacity:.3;cursor:default}.ask .stops li>.text{margin-inline-start:40px;padding:0;font-size:15px}.ask .stops .field{background:var(--bg);margin:6px 0;width:calc(100% - 8px)}
.ask .row .two{display:block}.ask .row small{display:block;color:var(--muted);font-size:15px;margin-top:2px}.ask .route{margin:22px 0 4px}.ask .route li{display:flex;background:var(--panel);border-radius:18px;padding:16px}.ask .route li>div{flex:1;min-width:0}.ask .route a{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--text);font-size:17px;font-weight:600;text-decoration:none;min-height:28px}.ask .route p{margin:4px 0 0;font-size:16px;line-height:1.45;color:var(--muted)}.ask .day h1{margin-bottom:8px}.ask .about{font-size:17px;line-height:1.5;margin:0}.ask .cover{width:100%;max-height:300px;object-fit:cover;border-radius:22px;margin-bottom:18px}.ask .saved{margin:0 0 20px}
.ask .lead{font-size:17px;line-height:1.45;margin:0 0 18px}.ask .days h1,.ask .on .none{margin-bottom:10px}.ask a.kind{text-decoration:none}.ask .on .chips+.chips{margin-top:12px}.ask .on .chips{margin-bottom:4px}.ask .on .none{margin-top:32px}.ask .on .main{display:flex;align-items:center;justify-content:center;gap:9px}

.ask a.main{display:flex;align-items:center;justify-content:center}.ask a.main,.ask a.row,.ask a.chip{text-decoration:none;box-sizing:border-box}.ask .main.first{margin:0 0 14px}.ask .gap{margin-top:18px!important}.ask .pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ask .live{display:flex;align-items:center;gap:9px;color:#0b6b57;font-weight:700;font-size:17px;margin:0 0 6px}.ask.dark .live{color:#6fdcc0}.ask .live i{width:10px;height:10px;border-radius:50%;background:currentColor}.ask .stop{background:var(--panel);border-radius:18px;padding:14px 18px}.ask .stop p{margin:0}.ask .stop b{display:block;font-size:17px}.ask .stop small{display:block;font-size:15px;color:var(--muted);margin-top:2px}.ask .stop .text{padding:0}.ask .stop .chips{margin-top:10px}.ask .stop .chip:not(.on){background:var(--bg)}
.ask .out{display:grid;gap:12px;margin-top:18px}.ask .out article{background:var(--panel);border-radius:20px;padding:6px 16px 16px}.ask .out .kind{padding:8px 0;background:none}.ask .out .live,.ask .out .soon{font-size:16px;font-weight:700;margin:2px 0 4px}.ask .out .soon{color:var(--link)}.ask .out .spot{margin:0 0 4px;font-size:16px;line-height:1.4}.ask .out .chips{margin-top:12px}.ask .out .chip{background:var(--bg)}.ask .around{height:46vh;min-height:280px;border-radius:20px;overflow:hidden;margin-top:14px;position:relative;z-index:0}.ask .owner{margin-top:26px}
.ask .events{display:grid;gap:10px;margin-top:20px}.ask .events>*{display:flex;align-items:center;gap:14px;background:var(--panel);border-radius:20px;padding:12px;color:var(--text);text-decoration:none}.ask .events .pic{flex:none;width:84px;height:84px;border-radius:14px;overflow:hidden;background:var(--tint);color:var(--link);display:grid;place-items:center}.ask .events .pic img{width:100%;height:100%;object-fit:cover}.ask .events .tx{flex:1;min-width:0}.ask .events em{font-style:normal;color:var(--link);font-weight:600;font-size:15px}.ask .events b{display:block;font-size:17px;line-height:1.3;margin:2px 0}.ask .events small{font-size:15px;color:var(--muted)}
.ask .kept{display:flex;align-items:center;border-radius:18px;background:var(--panel)}.ask .kept a{flex:1;min-width:0;display:flex;align-items:center;gap:14px;padding:12px 4px 12px 12px;color:var(--text);text-decoration:none}.ask .kept a:last-child{padding-inline-end:16px}.ask .kept .pic{flex:none;width:56px;height:56px;border-radius:14px;overflow:hidden;background:var(--tint);color:var(--link);display:grid;place-items:center}.ask .kept .pic img{width:100%;height:100%;object-fit:cover}.ask .kept .tx{flex:1;min-width:0}.ask .kept b{display:block;font-size:17px;line-height:1.3}.ask .kept small{display:block;font-size:15px;line-height:1.4;color:var(--muted);margin-top:2px}.ask .kept p{margin:4px 0 0;font-size:15px;line-height:1.4}.ask .kept button{flex:none;width:48px;height:56px;border:0;background:none;color:var(--link);display:grid;place-items:center;cursor:pointer}.ask .undo{display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;bottom:88px}
.ask .me{text-align:center;margin-bottom:26px}.ask .me .face{width:96px;height:96px;margin:0 auto 14px;border-radius:50%;overflow:hidden;background:var(--tint);color:var(--link);display:grid;place-items:center;font-size:38px;font-weight:700}.ask .me .face img{width:100%;height:100%;object-fit:cover}.ask .me h1{margin:0}.ask .me p{margin:6px auto 0;color:var(--muted);font-size:16px;line-height:1.45;max-width:420px}.ask .me p.bio{color:var(--text)}.ask .me nav{display:flex;justify-content:center;gap:10px;margin-top:14px}.ask .me nav a{width:44px;height:44px;border-radius:50%;background:var(--panel);color:var(--text);display:grid;place-items:center}.ask .me .chip{display:inline-block;margin-top:16px;text-decoration:none;font-weight:600}
.ask .kind .when{flex:none;margin:0;color:var(--muted);font-size:14px}.ask .kind .sq{font-weight:700}.ask .talk{display:grid;gap:10px;min-height:120px}.ask .talk>div{max-width:82%;justify-self:start}.ask .talk>div p{margin:0;padding:11px 16px;border-radius:20px;border-end-start-radius:6px;background:var(--panel);font-size:17px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}.ask .talk small{display:block;margin:4px 12px 0;font-size:13px;color:var(--muted)}.ask .talk .mine{justify-self:end;text-align:end}.ask .talk .mine p{background:var(--accent);color:#fff;text-align:start;border-end-start-radius:20px;border-end-end-radius:6px}.ask .say{display:flex;align-items:flex-end;gap:8px;margin-top:20px;padding:6px;border-radius:27px;background:var(--panel)}.ask .say textarea{flex:1;min-width:0;border:0;background:none;color:var(--text);font:inherit;font-size:17px;line-height:1.35;padding:10px 12px;resize:none;outline:none;field-sizing:content;max-height:160px}.ask .say:focus-within{box-shadow:0 0 0 2px var(--link)}.ask .say button{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;cursor:pointer}.ask .say button:disabled{opacity:.4}
.ask .stack{display:grid;gap:12px}.ask .stack article{border-radius:22px;color:#fff;overflow:hidden}.ask .stack .face{display:flex;align-items:center;gap:14px;width:100%;min-height:92px;padding:18px;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;text-shadow:0 1px 2px #0006}.ask .stack img,.ask .stack i{flex:none;width:54px;height:54px;border-radius:50%;object-fit:cover;background:#0003;display:grid;place-items:center;font-style:normal;font-size:22px;font-weight:700}.ask .stack b{display:block;font-size:19px;line-height:1.25}.ask .stack small{display:block;font-size:15px;margin-top:3px}.ask .stack .do{display:flex;flex-wrap:wrap;gap:8px;padding:0 18px 18px}.ask .stack .do>*{min-height:44px;display:inline-flex;align-items:center;padding:0 17px;border:0;border-radius:22px;background:#fff;color:#202124;font:inherit;font-size:16px;font-weight:600;text-decoration:none;cursor:pointer}
.ask .said article{background:var(--panel);border-radius:20px;padding:16px 18px;margin-bottom:10px}.ask .said p{margin:0 0 10px;font-size:16px;line-height:1.45}.ask .said .by{display:flex;justify-content:space-between;gap:12px}.ask .said time{color:var(--muted);font-size:15px;white-space:nowrap}.ask .said .words{font-size:17px;white-space:pre-wrap;overflow-wrap:anywhere}.ask .said p small{display:block;font-size:14px;font-weight:600;color:var(--muted)}.ask .said .good small{color:#0b6b57}.ask .said .headsup small{color:#8a5200}.ask.dark .said .good small{color:#6fdcc0}.ask.dark .said .headsup small{color:#ffc56e}.ask .said .note{padding:13px 16px;margin:0}.ask .main.soft{background:var(--panel);color:var(--link)}
    `}</style>
  </main>;
}
