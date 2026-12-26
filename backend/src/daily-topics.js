// Teacher-only projection. Never mutate a published release or replace legacy sections.
export const roots=[
  "自然、地理与环境",
  "动物与生物",
  "运动与休闲",
  "教育与学科",
  "交通、旅行与住宿",
  "医疗、身体与公共卫生",
  "日常生活与消费",
  "社会、工作与公共设施",
  "时间、数字与数据",
  "形状与材料"
];
const routes=new Map(Object.entries({
  "洲名｜Continents": "自然、地理与环境 / 大洲",
  "大洋｜Oceans": "自然、地理与环境 / 大洋",
  "大洲与大洋 Continents & Oceans": "自然、地理与环境 / 大洲与大洋",
  "常见国家与国籍 Countries & Nationalities": "自然、地理与环境 / 国家与国籍",
  "地理概念｜Geography": "自然、地理与环境 / 地理概念",
  "地貌｜Landforms": "自然、地理与环境 / 地貌",
  "地理、地形与自然环境 Geography & Landscape": "自然、地理与环境 / 自然地理",
  "自然与地理环境 Nature & Geography": "自然、地理与环境 / 自然地理",
  "天气｜Weather": "自然、地理与环境 / 天气与气候",
  "天气、自然与环境 Weather, Nature & Environment": "自然、地理与环境 / 天气与气候",
  "天气、气候与自然灾害 Weather, Climate & Natural Disasters": "自然、地理与环境 / 气候与自然灾害",
  "环境、污染与化学 Environment, Pollution & Chemistry": "自然、地理与环境 / 污染、环境与化学",
  "动物分类｜Animal Classification": "动物与生物 / 动物分类",
  "动物与生物分类 Animals & Biology": "动物与生物 / 动物与生物基础",
  "动物补充 Animals": "动物与生物 / 动物与生物基础",
  "家畜｜Farm Animals": "动物与生物 / 家畜",
  "陆地哺乳动物｜Mammals": "动物与生物 / 陆地哺乳动物",
  "水生动物｜Aquatic Animals": "动物与生物 / 水生动物",
  "鸟类｜Birds": "动物与生物 / 鸟类",
  "昆虫与小动物｜Insects": "动物与生物 / 昆虫与小动物",
  "爬行与两栖｜Reptiles & Amphibians": "动物与生物 / 爬行与两栖",
  "田径｜Athletics": "运动与休闲 / 田径",
  "格斗及技巧运动｜Combat & Skill Sports": "运动与休闲 / 格斗及技巧运动",
  "水上与户外｜Outdoor & Water Sports": "运动与休闲 / 水上与户外",
  "球拍运动｜Racket Sports": "运动与休闲 / 球拍运动",
  "球类与团队运动｜Team Sports": "运动与休闲 / 球类与团队运动",
  "冬季运动｜Winter Sports": "运动与休闲 / 冬季运动",
  "爱好、运动与娱乐 Hobbies, Sports & Entertainment": "运动与休闲 / 爱好与娱乐",
  "爱好与日常休闲 (Hobbies & Leisure)": "运动与休闲 / 爱好与娱乐",
  "校园与教育 Campus & Education": "教育与学科 / 校园与教育",
  "校园行政与课程 Course & Campus Administration": "教育与学科 / 校园行政与课程",
  "图书馆与学习 Library & Study": "教育与学科 / 图书馆与学习",
  "常见学科与专业 Academic Subjects & Majors": "教育与学科 / 学科与专业概览",
  "学校常见科目｜School Subjects": "教育与学科 / 学校常见科目",
  "自然科学课程｜Natural Sciences": "教育与学科 / 自然科学",
  "人文社科课程｜Humanities & Social Sciences": "教育与学科 / 人文社科",
  "专业与应用学科｜Applied Subjects": "教育与学科 / 专业与应用学科",
  "交通工具｜Transport": "交通、旅行与住宿 / 交通工具",
  "交通与出行 Transportation & Travel": "交通、旅行与住宿 / 交通与出行",
  "交通与旅行补充 Transport & Travel": "交通、旅行与住宿 / 交通与出行",
  "住宿与房屋 Accommodation & Housing": "交通、旅行与住宿 / 住宿与房屋",
  "方向、位置与地图 Directions & Location": "交通、旅行与住宿 / 方向、位置与地图",
  "医疗与健康 Health & Medicine": "医疗、身体与公共卫生 / 医疗与健康",
  "医疗与身体 Health & Body": "医疗、身体与公共卫生 / 身体与健康",
  "疾病、公共卫生与灾疫 Disease & Public Health": "医疗、身体与公共卫生 / 疾病、公共卫生与灾疫",
  "食物与饮食 Food & Diet": "日常生活与消费 / 食物与饮食",
  "食物、购物与餐厅 Food, Shopping & Restaurants": "日常生活与消费 / 购物与餐厅",
  "科技与日常物品 Technology & Daily Items": "日常生活与消费 / 科技与日常物品",
  "衣物、身体与日常用品 Clothing, Body & Everyday Items": "日常生活与消费 / 衣物与日用品",
  "家庭与生活 Household & Daily Life": "日常生活与消费 / 家庭与生活",
  "个人信息与报名 Personal Information & Registration": "社会、工作与公共设施 / 个人信息与报名",
  "公共地点｜Public Facilities": "社会、工作与公共设施 / 公共地点与设施",
  "常见地点与公共设施 Places & Facilities": "社会、工作与公共设施 / 公共地点与设施",
  "工作与职业 Work & Occupations": "社会、工作与公共设施 / 工作与职业",
  "职业｜Occupations": "社会、工作与公共设施 / 工作与职业",
  "工作与职场 Workplace": "社会、工作与公共设施 / 职场事务",
  "时间、日期与季节 Time, Dates & Seasons": "时间、数字与数据 / 日期与季节",
  "时间表达 Time Expressions": "时间、数字与数据 / 时间表达",
  "数字、价格与单位 Numbers, Prices & Units": "时间、数字与数据 / 数字、价格与单位",
  "统计、比例与研究数据 Statistics & Research Data": "时间、数字与数据 / 统计、比例与研究数据",
  "形状｜Shapes": "形状与材料 / 形状",
  "材料｜Materials": "形状与材料 / 材料",
  "高频形状与材质 Shapes & Materials": "形状与材料 / 形状与材质基础"
}));
const tags=new Map(Object.entries({
  "V2 扩展｜Recognition 专项补充 Recognition Additions": "来源 · V2 扩展",
  "常见听力拼写易错词 Spelling Traps": "学习 · 拼写易错",
  "英美常见替换 British / American English": "学习 · 英美替换",
  "高频动作 Verbs": "词性 · 动词",
  "高频形容词 Adjectives": "词性 · 形容词"
}));
// Only these baseline IDs need a semantic destination when all their sections are tags.
const supplement=new Map([
 ['w_00a3bd571d27f5','社会、工作与公共设施 / 职场事务'], // create
 ['w_047fa01fdaa931','交通、旅行与住宿 / 交通与出行'], // holiday
 ['w_04f6fd6ecbdb66','日常生活与消费 / 家庭与生活'], // dirty
 ['w_04ffa4d7e7106e','日常生活与消费 / 购物与餐厅'], // reasonable
 ['w_0664b2cd5f2abe','日常生活与消费 / 家庭与生活'], // comfortable
 ['w_06bc2ae46485bf','社会、工作与公共设施 / 职场事务'], // decide
 ['w_06bc4b09be2406','教育与学科 / 学习与表达'], // compare
 ['w_0c4d65cf315e81','社会、工作与公共设施 / 沟通与协作'], // recommend
 ['w_115f7c93836e1a','社会、工作与公共设施 / 沟通与协作'], // join
 ['w_11e4af6304b9a7','社会、工作与公共设施 / 职场事务'], // develop
 ['w_13ba62384db59a','社会、工作与公共设施 / 职场事务'], // build
 ['w_16bd1a21f5deb2','交通、旅行与住宿 / 交通与出行'], // one-way ticket
 ['w_18db2cb28ccdf8','社会、工作与公共设施 / 职场事务'], // prepare
 ['w_1bddeb0fd6f240','形状与材料 / 材料'], // heavy
 ['w_1e3d5ae4001c0a','社会、工作与公共设施 / 沟通与协作'], // require
 ['w_22e2de6c7084c1','教育与学科 / 学习与表达'], // explain
 ['w_270002bc42327f','教育与学科 / 学校常见科目'], // science
 ['w_2747519265bf15','医疗、身体与公共卫生 / 身体与健康'], // weak
 ['w_279ddb1a40323d','教育与学科 / 学习与表达'], // important
 ['w_284aeea2d531d5','社会、工作与公共设施 / 职场事务'], // design
 ['w_28db3d17ab33ae','教育与学科 / 学习与表达'], // describe
 ['w_2cac754d5549f0','社会、工作与公共设施 / 职场事务'], // check
 ['w_2e57eac17a8ef8','教育与学科 / 校园与教育'], // college
 ['w_2ef5bea56376f3','日常生活与消费 / 家庭与生活'], // full
 ['w_2f582c5ec2b3b9','教育与学科 / 学习与表达'], // impossible
 ['w_2f799b92b92144','教育与学科 / 学习与表达'], // different
 ['w_310a519c0240b7','社会、工作与公共设施 / 社会与文化'], // committee
 ['w_31ab89bcd6995a','社会、工作与公共设施 / 职场事务'], // continue
 ['w_31dcf29ae6014e','日常生活与消费 / 家庭与生活'], // empty
 ['w_38c9b36b3ccdf6','教育与学科 / 学习与表达'], // wrong
 ['w_3ce032f666d3c2','时间、数字与数据 / 统计、比例与研究数据'], // questionnaire
 ['w_3d1363c3cd0f69','日常生活与消费 / 家庭与生活'], // noisy
 ['w_3f8eb45480b0f4','社会、工作与公共设施 / 社会与文化'], // modern
 ['w_40febb9a2809b9','教育与学科 / 学习与表达'], // simple
 ['w_41002d3b2ef477','社会、工作与公共设施 / 公共地点与设施'], // centre
 ['w_43e29691351116','日常生活与消费 / 购物与餐厅'], // choose
 ['w_465844d6102325','教育与学科 / 校园与教育'], // attend
 ['w_479bd4c805b34b','日常生活与消费 / 购物与餐厅'], // deliver
 ['w_4abb571f4abcff','社会、工作与公共设施 / 公共地点与设施'], // private
 ['w_4c66b038aec444','教育与学科 / 校园与教育'], // university
 ['w_4c964dd27ef0ad','教育与学科 / 学习与表达'], // improve
 ['w_4da99632b6d8ac','社会、工作与公共设施 / 公共地点与设施'], // dangerous
 ['w_4ecfd35de796ee','交通、旅行与住宿 / 交通与出行'], // depart
 ['w_501e7c22269f65','社会、工作与公共设施 / 沟通与协作'], // provide
 ['w_51cb093ac5c749','交通、旅行与住宿 / 交通与出行'], // enter
 ['w_5304b877321a05','医疗、身体与公共卫生 / 医疗与健康'], // drugstore
 ['w_53af8689132194','教育与学科 / 学习与表达'], // necessary
 ['w_54983579ee8c9f','教育与学科 / 校园与教育'], // language
 ['w_5870064ae9e934','日常生活与消费 / 购物与餐厅'], // suitable
 ['w_5fbe4ff8441930','社会、工作与公共设施 / 公共地点与设施'], // lift
 ['w_65ed82cf63a461','日常生活与消费 / 家庭与生活'], // beautiful
 ['w_699b31f6ffd213','社会、工作与公共设施 / 沟通与协作'], // contact
 ['w_6cb5696f2cd0b0','社会、工作与公共设施 / 公共地点与设施'], // line
 ['w_6dc911821863ea','交通、旅行与住宿 / 交通与出行'], // visit
 ['w_6de39d4565ab49','社会、工作与公共设施 / 公共地点与设施'], // public
 ['w_6fd6bae33d4925','日常生活与消费 / 家庭与生活'], // bright
 ['w_6ff02e971888e2','社会、工作与公共设施 / 职场事务'], // produce
 ['w_7171c09145110e','日常生活与消费 / 家庭与生活'], // common
 ['w_73052ff82654ed','社会、工作与公共设施 / 沟通与协作'], // call
 ['w_75a92ea014be2f','日常生活与消费 / 家庭与生活'], // dark
 ['w_75ebe5750e7c95','日常生活与消费 / 家庭与生活'], // clean
 ['w_7665a28aad9c15','社会、工作与公共设施 / 社会与文化'], // traditional
 ['w_773e02add7364d','社会、工作与公共设施 / 沟通与协作'], // information
 ['w_784f191b7446c3','社会、工作与公共设施 / 社会与文化'], // ancient
 ['w_79a7a5aabb0655','社会、工作与公共设施 / 社会与文化'], // international
 ['w_7a6900f2a40fea','社会、工作与公共设施 / 沟通与协作'], // confirm
 ['w_7d199e3876ae3f','教育与学科 / 学习与表达'], // include
 ['w_814783916ecfbc','日常生活与消费 / 家庭与生活'], // quiet
 ['w_85198c2411d6a0','医疗、身体与公共卫生 / 身体与健康'], // strong
 ['w_8e6e99b737f085','社会、工作与公共设施 / 公共地点与设施'], // crowded
 ['w_8eda38fad125d6','医疗、身体与公共卫生 / 医疗与健康'], // chemist
 ['w_95ac7be439a4de','日常生活与消费 / 家庭与生活'], // convenient
 ['w_96ba700d16b916','教育与学科 / 学校常见科目'], // maths
 ['w_9897ba27399c24','社会、工作与公共设施 / 社会与文化'], // development
 ['w_9ad82cab436d4d','自然、地理与环境 / 污染、环境与化学'], // protect
 ['w_9d5976a9e62c92','交通、旅行与住宿 / 交通与出行'], // vacation
 ['w_a315992455bd5b','社会、工作与公共设施 / 职场事务'], // complete
 ['w_aa472c3ea55fb6','时间、数字与数据 / 统计、比例与研究数据'], // collect
 ['w_ae0dff4a8a52e0','交通、旅行与住宿 / 交通与出行'], // arrive
 ['w_afdf344ea6856b','日常生活与消费 / 购物与餐厅'], // cheap
 ['w_b1c0c919444dca','社会、工作与公共设施 / 公共地点与设施'], // queue
 ['w_bca1d258325f2b','社会、工作与公共设施 / 沟通与协作'], // support
 ['w_c112b5018d4ac5','运动与休闲 / 爱好与娱乐'], // programme
 ['w_c2a9aae0ed2af1','医疗、身体与公共卫生 / 医疗与健康'], // serious
 ['w_c3530bc624303a','社会、工作与公共设施 / 沟通与协作'], // suggest
 ['w_c39b2bf0aa8e02','日常生活与消费 / 购物与餐厅'], // expensive
 ['w_c3c7bdc5fc702b','日常生活与消费 / 购物与餐厅'], // receive
 ['w_c7bae6102c05dc','社会、工作与公共设施 / 公共地点与设施'], // safe
 ['w_c82480f873678f','社会、工作与公共设施 / 公共地点与设施'], // elevator
 ['w_d0c81c52670cab','日常生活与消费 / 家庭与生活'], // special
 ['w_d7700b320468ed','社会、工作与公共设施 / 沟通与协作'], // reply
 ['w_d8c44c2a2a16bc','日常生活与消费 / 购物与餐厅'], // replace
 ['w_dba523970af8ce','教育与学科 / 学习与表达'], // possible
 ['w_e6a32e8b5d3416','社会、工作与公共设施 / 社会与文化'], // government
 ['w_ea22760b05832b','交通、旅行与住宿 / 交通与出行'], // souvenir
 ['w_ea980a770c951b','社会、工作与公共设施 / 沟通与协作'], // offer
 ['w_ec7c3634fb6b89','社会、工作与公共设施 / 职场事务'], // successful
 ['w_edf98362ba1f87','教育与学科 / 学习与表达'], // difficult
 ['w_f2233449e00861','教育与学科 / 学习与表达'], // correct
 ['w_f2550b6b3f5b1c','交通、旅行与住宿 / 交通与出行'], // leave
 ['w_f2992c883fc082','日常生活与消费 / 购物与餐厅'], // popular
 ['w_fae1b7e6e71245','交通、旅行与住宿 / 交通与出行'], // travelling
 ['w_fd8f8e71ee406c','时间、数字与数据 / 统计、比例与研究数据'], // reduce
 ['w_ff77d7505fe9a0','医疗、身体与公共卫生 / 医疗与健康'], // prevent
]);

export const review='待分类审核';
const paths=new Set([...routes.values(),...supplement.values()]);
const normalize=s=>String(s).normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const aliases=new Map();
for(const [section,path] of routes)aliases.set(normalize(section),path);
for(const path of paths){
 aliases.set(normalize(path),path);
 aliases.set(normalize(path.split(' / ')[1]),path);
}
for(const [section,tag] of tags)aliases.set(normalize(section),tag);
export function destination(section){
 return aliases.get(normalize(section))||review;
}
export function classify(word){
 const topics=new Set(),labels=new Set(),unknown=new Set();
 for(const section of word.sections||[]){
  const target=destination(section);
  if(target===review)unknown.add(section);
  else if(paths.has(target))topics.add(target);
  else labels.add(target);
 }
 if(labels.size&&supplement.has(word.id))topics.add(supplement.get(word.id));
 if(!topics.size||unknown.size)topics.add(review+' / '+(unknown.size?'未匹配分类':'仅标签或无分类'));
 return {topics:[...topics],tags:[...labels],unknown:[...unknown]};
}
export function associated(word,section){
 const target=destination(section);
 if(target===review)return word.sections.some(x=>normalize(x)===normalize(section));
 const result=classify(word);
 return result.topics.includes(target)||result.tags.includes(target);
}
export function topicIndex(words){
 const tree=new Map(roots.map(root=>[root,new Map()]));
 const labels=new Map(),audit=new Map(),seen=new Set();
 for(const word of words){
  if(!word.id||seen.has(word.id))throw Error('词条 ID 缺失或重复');
  seen.add(word.id);
  const {topics,tags}=classify(word);
  if(tags.length)labels.set(word.id,tags);
  for(const source of new Set(word.sections||[])){
   if(!audit.has(source))audit.set(source,{source,target:destination(source),count:0});
   audit.get(source).count++;
  }
  for(const path of topics){
   const [root,leaf]=path.split(' / ');
   if(!tree.has(root))tree.set(root,new Map());
   const leaves=tree.get(root);
   if(!leaves.has(leaf))leaves.set(leaf,[]);
   leaves.get(leaf).push(word.id);
  }
 }
 const groups=Array.from(tree,([name,leaves])=>({
  name,count:new Set([...leaves.values()].flat()).size,
  children:Array.from(leaves,([title,ids])=>({title,ids})).sort((a,b)=>a.title.localeCompare(b.title,'zh'))
 }));
 return {groups,labels:Object.fromEntries(labels),mapping:[...audit.values()],choices:[...paths],total:seen.size};
}
