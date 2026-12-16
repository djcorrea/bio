import test from 'node:test';
import assert from 'node:assert/strict';
import {destinationWithSource} from '../public/assets/traffic-source.js';
const dest='https://hotfans.me/melissamello?utm_source=instagram&utm_campaign=bio_melissa';
test('bio handoff carries identified source instead of always claiming Instagram',()=>{
 for(const [context,expected] of [[{},'direct'],[{userAgent:'Instagram 1'},'instagram'],[{userAgent:'FBAN/FBIOS;FBAV/3'},'facebook'],[{referrer:'https://l.facebook.com/'},'facebook'],[{referrer:'https://l.instagram.com/'},'instagram'],[{search:'?utm_source=facebook',userAgent:'Instagram'},'facebook'],[{search:'?utm_source=email'},'other'],[{referrer:'https://facebook.com.evil/'},'other']]){
  const url=new URL(destinationWithSource(dest,context));assert.equal(url.searchParams.get('utm_source'),expected);assert.equal(url.searchParams.get('utm_campaign'),'bio_melissa');assert.equal(url.pathname,'/melissamello');
 }
});
