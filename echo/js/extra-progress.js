/* Extension progress is separate, preserving echo-progress-v2 and older versions. */
(function(root){'use strict';const KEY='echo-extra-progress-v1';
function load(storage){try{const v=JSON.parse(storage?.getItem(KEY)||'{}');return {version:1,chapters:v&&v.chapters&&typeof v.chapters==='object'&&!Array.isArray(v.chapters)?v.chapters:{},plants:Array.isArray(v.plants)?[...new Set(v.plants.filter(x=>/^[3-7]-[0-2]$/.test(x)))]:[]}}catch{return {version:1,chapters:{},plants:[]}}}
function save(storage,data){try{storage?.setItem(KEY,JSON.stringify(data));return !!storage}catch{return false}}
const api={KEY,load,save};if(typeof module!=='undefined')module.exports=api;else root.EchoExtra=api;
})(globalThis);
