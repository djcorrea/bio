// Carry only a broad source category across the bio → gallery handoff.
// Do not forward the full referrer, click identifiers or arbitrary query values.
export function destinationWithSource(destination,{search='',referrer='',origin='',userAgent=''}={}) {
 const explicit=(new URLSearchParams(search).get('utm_source')||'').trim().toLowerCase();
 let source;
 if(['instagram','ig','insta','instagram_ads'].includes(explicit))source='instagram';
 else if(['facebook','fb','fbads','facebook_ads'].includes(explicit))source='facebook';
 else if(explicit)source=explicit==='direct'?'direct':'other';
 if(!source)try{const ref=new URL(referrer);if(ref.origin!==origin){if(ref.hostname==='instagram.com'||ref.hostname.endsWith('.instagram.com'))source='instagram';else if(ref.hostname==='facebook.com'||ref.hostname.endsWith('.facebook.com'))source='facebook';else source='other'}}catch{}
 if(!source)source=/Instagram/i.test(userAgent)?'instagram':/FBAN|FBAV|FB_IAB/i.test(userAgent)?'facebook':'direct';
 const url=new URL(destination);url.searchParams.set('utm_source',source);url.searchParams.set('utm_medium','social');
 return url.href;
}
