import Script from 'next/script';

export function Analytics() {
  // Google tag for abeerx.com (GA4). Can be overridden with NEXT_PUBLIC_GA_ID in Vercel.
  const GA_TRACKING_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-S6ZZ4QN62F';
  // Google Ads account tag, e.g. AW-123456789 (Google Ads > Goals > Conversions > your purchase action)
  const ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
  // Meta Pixel "abeerx.com Pixel" (Business: AbeerX Perfumes Kuwait). Override with NEXT_PUBLIC_META_PIXEL_ID in Vercel.
  const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1635191891252770';
  // Snap Pixel (Snapchat ad account "Abeerx Perfumes Self Service"). Override with NEXT_PUBLIC_SNAP_PIXEL_ID in Vercel.
  const SNAP_PIXEL_ID = process.env.NEXT_PUBLIC_SNAP_PIXEL_ID || '3c3143f7-e67b-4cbc-98bf-197596c254aa';
  const TAG_ID = GA_TRACKING_ID || ADS_ID;

  return (
    <>
      {/* Google tag (GA4 and/or Google Ads share one gtag.js) */}
      {TAG_ID && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${TAG_ID}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){window.dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              ${GA_TRACKING_ID ? `gtag('config', '${GA_TRACKING_ID}');` : ''}
              ${ADS_ID ? `gtag('config', '${ADS_ID}', { allow_enhanced_conversions: true });` : ''}
            `}
          </Script>
        </>
      )}

      {/* Meta Pixel */}
      {META_PIXEL_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${META_PIXEL_ID}');
            fbq('track', 'PageView');
          `}
        </Script>
      )}

      {/* Snap Pixel */}
      {SNAP_PIXEL_ID && (
        <Script id="snap-pixel" strategy="afterInteractive">
          {`
            (function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function()
            {a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};
            a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;
            r.src=n;var u=t.getElementsByTagName(s)[0];
            u.parentNode.insertBefore(r,u);})(window,document,
            'https://sc-static.net/scevent.min.js');
            snaptr('init', '${SNAP_PIXEL_ID}', {});
            snaptr('track', 'PAGE_VIEW');
          `}
        </Script>
      )}
    </>
  );
}
