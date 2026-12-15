// Design rule: resource icons are flat, built only from filled shapes, with no outline strokes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const E=require('../shared/engine');
const pub=f=>fs.readFileSync(path.join(__dirname,'..','public',f),'utf8');
const client=pub('client.js');

function resourceArt(){
  const m=client.match(/\n\s*const art = (\{[\s\S]*?\n\s*\});/);
  assert.ok(m,'const art = {...} not found in public/client.js');
  return Function('"use strict";return ('+m[1]+');')();
}
const STROKE=/stroke|outline|<text|<line|<polyline/i;

test('every resource, commodity and gold has icon artwork',()=>{
  const art=resourceArt();
  for(const k of [...E.ALL,'gold']) assert.equal(typeof art[k],'string',k+' has no icon');
});

test('resource icon definitions contain no strokes or outlines',()=>{
  for(const [k,svg] of Object.entries(resourceArt())){
    assert.doesNotMatch(svg,STROKE,k+' icon uses a stroke; build it from filled shapes');
    assert.match(svg,/fill="#/,k+' icon has no filled shapes');
    assert.doesNotMatch(svg,/fill="none"/,k+' icon has an unfilled shape');
    assert.doesNotMatch(svg,/[^\x00-\x7f]/,k+' icon contains a text glyph');
  }
});

test('icon wrappers add no stroke',()=>{
  for(const name of ['icon','stamp']){
    const m=client.match(new RegExp('const '+name+' = [^\\n]*'));
    assert.ok(m,name+' helper not found');
    assert.doesNotMatch(m[0],STROKE,name+' helper adds a stroke');
  }
});

test('CSS adds no outline to resource icons',()=>{
  const css=fs.readdirSync(path.join(__dirname,'..','public')).filter(f=>f.endsWith('.css')).map(pub).join('\n');
  const outline=/(^|[;{\s])(stroke(-width)?|border(-(top|right|bottom|left|width|color|style))?|outline|-webkit-text-stroke|text-shadow|filter)\s*:/;
  for(const [,sel,body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
    if(!/\.resource\b|\.receipt svg|\.haul svg/.test(sel)) continue;
    assert.doesNotMatch(body,outline,'outline-style rule on resource icon: '+sel.trim());
  }
});

test('no emoji or text glyph stands in for a resource icon',()=>{
  const glyphs=/[🌲🌳🪵🧱🐑🐏🌾🪨⛰💎📜🧵🪙💰]|✦ GOLD/u;
  for(const f of ['index.html','client.js','cities.js','tableExtras.js']) assert.doesNotMatch(pub(f),glyphs,f+' uses a glyph for a resource');
});
