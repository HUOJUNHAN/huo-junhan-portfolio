/* Nine supplied concept sheets. These are gallery records, not playable 3D models. */
(function(root){'use strict';
const characters=[
 {id:'01',slug:'traveler',name:'旅者',role:'主角 / 探索者',short:'提灯追寻遗迹中的失落旋律。',description:'在回声侵蚀的遗迹中醒来的探索者，携带能够捕捉声迹的古老提灯，沿着散落的旋律寻找失落的记忆。',face:'银白短发，暖金色眼睛，常戴兜帽。',clothing:'象牙白斗篷、金色植物纹样与深色短装。',props:'古老提灯、圆形徽记。',color:'#d4b578',mainWidth:450},
 {id:'02',slug:'linglan',name:'铃兰',role:'治愈 / 引导',short:'以花铃和微光安抚紊乱的回声。',description:'温柔的花灵引路者，能够感知声音残留中的情绪，以花铃与微光安抚紊乱的回声，为旅者指引方向。',face:'浅银紫长发、紫色眼睛与花朵发饰。',clothing:'白紫渐层的花瓣裙、轻纱与金色饰边。',props:'花铃、蝴蝶光灵与花朵饰物。',color:'#c2a5dd',mainWidth:470},
 {id:'03',slug:'lengyin',name:'棱音',role:'记录 / 解析',short:'采集并解析声波碎片的机械记录员。',description:'古代遗迹留下的微型机械记录员，负责采集、分类和解析声波碎片，是队伍的移动档案与分析助手。',face:'深色屏幕面部、发光眼睛与圆形机械耳罩。',clothing:'象牙白外壳、金色机构和植物纹披肩。',props:'蓝色晶体、耳侧声学装置。',color:'#9dbfdf',mainWidth:400},
 {id:'04',slug:'luxi',name:'露希',role:'自然 / 共鸣',short:'聆听植物与土地的低语。',description:'与森林共鸣的自然守护者，能听见植物与土地留下的低语，借助生命之光引导众人穿越遗迹。',face:'浅绿色长发、绿色眼睛与白色花冠。',clothing:'白绿花瓣裙、叶片纹样与浅色长靴。',props:'植物提灯、斜挎包和蝶形光灵。',color:'#a9c18d',mainWidth:465},
 {id:'05',slug:'laien',name:'莱恩',role:'研究 / 支援',short:'把复杂声纹化作可以辨认的线索。',description:'专研古代声学与遗迹构造的学者，擅长将复杂声纹转化为线索，为探索提供理性分析和判断。',face:'深蓝短发、浅蓝眼睛与圆框眼镜。',clothing:'白色长外套、蓝色围巾和深色长裤。',props:'声学书籍、圆形声纹仪和耳机。',color:'#8eaed3',mainWidth:455},
 {id:'06',slug:'lan',name:'澜',role:'技术 / 修复',short:'用工具和蓝色能量修复失灵的装置。',description:'擅长机械维护与装置修复的年轻工程师，携带工具包和蓝色能量瓶，让失灵的声迹设备重新运转。',face:'深棕短发、蓝色眼睛与护目镜。',clothing:'白色外套、蓝色围巾、深色工装裤与系带靴。',props:'工具背包、蓝色能量瓶和发光面板。',color:'#8ac4dc',mainWidth:485},
 {id:'07',slug:'lin',name:'琳',role:'声纹 / 引导',short:'以蝶光与铃音编织记忆路径。',description:'能够进入声纹深处的共鸣引导者，以蝶形光灵与铃音为媒介，将碎片化旋律编织成记忆路径。',face:'浅紫银色长发、紫色眼睛与花朵发饰。',clothing:'带声纹细节的紫白花瓣裙和轻纱。',props:'蝶形光灵、铃铛与晶体吊饰。',color:'#d1a9e7',mainWidth:480},
 {id:'08',slug:'yeke',name:'夜珂',role:'记忆 / 档案',short:'守护被封存的故事与禁忌旋律。',description:'守护旧时代档案的记忆记录者，熟悉被封存的故事与禁忌旋律，追寻被遗忘的历史。',face:'深紫色长发、紫色眼睛与星月发饰。',clothing:'深紫长裙、星纹薄纱和金色枝叶装饰。',props:'星图书、月形挂饰与小型档案盒。',color:'#b39ad4',mainWidth:455},
 {id:'09',slug:'huaixu',name:'淮绪',role:'守护 / 谜团',short:'守望现实与回声世界交界的人。',description:'驻守回声边界的神秘守护者，持有蓝晶灯与古老徽记，知晓现实与回声世界之间的规则。',face:'银白长发、冷色眼睛与深色兜帽。',clothing:'深蓝长斗篷、金色饰边与高筒靴。',props:'蓝晶提灯与古老徽记。',color:'#9bb4d8',mainWidth:445}
].map(c=>Object.freeze({...c,preview:`codex-${c.id}.webp`,original:`${c.id}-${c.slug}.png`}));
const views=Object.freeze({sheet:{label:'完整设定',box:'0 0 1448 1086'},turn:{label:'多视角',box:'430 0 780 415'},face:{label:'面部表情',box:'1190 0 258 425'},detail:{label:'服装与道具',box:'400 405 1048 681'}});
const find=id=>characters.find(c=>c.id===String(id))||null;
const adjacent=(id,offset)=>{const i=characters.findIndex(c=>c.id===String(id));return i<0?null:characters[(i+offset%characters.length+characters.length)%characters.length]};
const api={characters:Object.freeze(characters),views,find,adjacent};if(typeof module!=='undefined')module.exports=api;else root.EchoCodex=api;
})(globalThis);
