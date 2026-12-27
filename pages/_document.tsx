import { Html, Head, Main, NextScript, DocumentProps } from 'next/document';

// RTL languages supported by Tavvy
const RTL_LOCALES = ['ar'];

// Runs before anything is drawn. Dark-mode visitors keep a dark blank page until their theme is ready.
const THEME_WAIT = `try{var m=localStorage.getItem('@tavvy_theme_mode')||'system';if(m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)){var r=document.documentElement;r.setAttribute('data-theme-wait','');setTimeout(function(){r.removeAttribute('data-theme-wait')},4000)}}catch(e){}`;

export default function Document(props: DocumentProps) {
  const locale = props.__NEXT_DATA__?.locale || 'en';
  const dir = RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';

  return (
    <Html lang={locale} dir={dir}>
      <Head>
        <script dangerouslySetInnerHTML={{ __html: THEME_WAIT }} />
        <style dangerouslySetInnerHTML={{ __html: 'html[data-theme-wait]{background:#111018}html[data-theme-wait] body{visibility:hidden}' }} />
        <noscript><style dangerouslySetInnerHTML={{ __html: 'html body{visibility:visible!important}' }} /></noscript>
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
