/* Versioned local archive; old echo-records and echo-settings are never deleted. */
(function(root){
'use strict';
const KEY='echo-progress-v2';
const defaults=()=>({version:2,fragments:[],plants:[],guardian:false,chapters:{}});
function parse(value){try{const o=JSON.parse(value);return o&&typeof o==='object'&&!Array.isArray(o)?o:null}catch{return null}}
function load(storage){const p=defaults();if(!storage)return p;try{
 const current=parse(storage.getItem(KEY));if(current?.version===2){p.fragments=Array.isArray(current.fragments)?[...new Set(current.fragments.filter(x=>/^echo-[0-2]$/.test(x)))]:[];p.plants=Array.isArray(current.plants)?[...new Set(current.plants.filter(x=>/^[0-2]-[0-2]$/.test(x)))]:[];p.guardian=current.guardian===true;p.chapters=current.chapters&&typeof current.chapters==='object'&&!Array.isArray(current.chapters)?current.chapters:{};return p}
 const legacy=parse(storage.getItem('echo-records'));if(legacy)for(let i=0;i<3;i++){const r=legacy[i];if(r&&Number.isFinite(r.pulses)&&r.pulses>=0)p.chapters[i]={pulses:r.pulses,moves:Number.isFinite(r.moves)?r.moves:0,legacy:true}}
 }catch{}return p}
function save(storage,p){try{storage?.setItem(KEY,JSON.stringify(p));return !!storage}catch{return false}}
function add(list,value){if(!list.includes(value))list.push(value)}
const api={KEY,defaults,load,save,add};if(typeof module!=='undefined')module.exports=api;else root.EchoArchive=api;
})(globalThis);
