# Question Quality Audit

Reviewed 2026-12-11 against PR #26 head 6e50feaa9f228c7ef465f860ee90570ef83da70b.

## Method and honest scope

This is an **AI-assisted editorial semantic review**, separate from automatic structural checks. It is not an independent human teacher review, psychometric calibration, or a guarantee that every learner interprets each item identically. All 256 original targets/options were read for semantic risk; all 96 independent items and all 24 application/family candidates were individually reviewed for accuracy, uniqueness, context, distractors, construct and language. Item decisions and reasons are below. A teacher can use this record for independent sign-off. No such sign-off is claimed.

Blocking = ambiguous competing correct answers or target/translation mismatch; Recommended = wording/context/metadata improvement; Acceptable = no substantive defect identified in this review, not calibrated.

## Findings and versions

- 352 recognition targets retained; 12 application and 12 family candidate items retained. Frequency band counts remain 38 / 129 / 143 / 42. No terms or measured wordfreq values added, inferred or replaced.
- 41 assessment-only legacy revisions: 31 contexts (including corrected elk/equestrian/canoeing), plus 10 weather adjective metadata corrections. Daily recognition source untouched.
- Independent senses: pilot-1 → pilot-2; three corrected items, remaining items revision 1.
- Extension: pilot-1-display-2 → pilot-2-quality; app_4 and app_8 revision 2, remaining items revision 1.
- Legacy overlay recognition-quality-2; all changed items revision 2. New frozen questions carry sourceId + contentVersion + revision. Use that tuple, not sourceId alone, for longitudinal comparison. Historical missing revision is 1 within the historical session version.
- No scoring, streak, stop or readiness threshold changed. Correcting weather POS can change newly sampled items under the existing POS-balancing rule; it does not change saved sessions.
- Wordfreq measures a lower-case **word form across uses**, not the frequency of the tested sense, grammatical category or word family. fly/seal/train high frequency is not evidence their animal/vehicle meanings are equally frequent. Context resolves the target but cannot repair that measurement limitation.
- The independent frequency file hash now tracks revised source wording; every ID/term/Zipf value is unchanged, and no frequency rerun is claimed.

## All changed legacy items

Source: recognition_v3_pilot version 3 + daily-zipf-pilot-1. Proposed version: recognition-quality-2. No daily practice file changed. Options below preserve their original order; the key is shown explicitly.

| Question ID / target | Issue / severity | Original context; key; options | Proposed context; key; options / POS | Reason and verification |
|---|---|---|---|---|
| r_260c5586274554 / diving | context/meaning / Recommended | no context; 跳水; 跳水 · 游泳 · 浮潜 · 赛艇 | She won a medal in the Olympic diving competition.; 跳水; 跳水 · 游泳 · 浮潜 · 赛艇; noun | Olympic competition selects springboard/platform sport, not underwater activity. Re-read target and all four options: retained a single intended translation.  |
| r_1ebc1c6794b2c3 / plain | context/meaning / Recommended | no context; 平原; 高原 · 岛屿 · 平原 · 冰川 | The village stands on a wide, flat plain.; 平原; 高原 · 岛屿 · 平原 · 冰川; noun | Landform selected by stands on and wide flat, not adjective plain. Re-read target and all four options: retained a single intended translation.  |
| r_2fcdb795980135 / fly | context/meaning / Recommended | no context; 苍蝇; 甲虫 · 苍蝇 · 蚂蚁 · 蚊子 | A fly landed on the food.; 苍蝇; 甲虫 · 苍蝇 · 蚂蚁 · 蚊子; noun | Count noun landing on food excludes the verb fly. Re-read target and all four options: retained a single intended translation.  |
| r_9858804a16d679 / seal | context/meaning / Recommended | no context; 海豹; 海狮 · 鲨鱼 · 章鱼 · 海豹 | A seal swam beside the boat.; 海豹; 海狮 · 鲨鱼 · 章鱼 · 海豹; noun | Living swimmer excludes stamp/closure/sealing. Re-read target and all four options: retained a single intended translation.  |
| r_ad0c2826c6260c / coach | context/meaning / Recommended | no context; 长途客车; 地铁 · 长途客车 · 有轨电车 · 公交车 | We travelled between the two cities by coach.; 长途客车; 地铁 · 长途客车 · 有轨电车 · 公交车; noun | Intercity travel selects passenger vehicle; Chinese bus distractor remains city service. Re-read target and all four options: retained a single intended translation.  |
| r_29796f3c704ade / train | context/meaning / Recommended | no context; 火车; 出租车 · 直升机 · 火车 · 飞机 | The train arrived at the station.; 火车; 出租车 · 直升机 · 火车 · 飞机; noun | Arrival at station selects rail vehicle, not training. Re-read target and all four options: retained a single intended translation.  |
| r_1a182002348ca7 / squash | context/meaning / Recommended | no context; 壁球; 匹克球 · 乒乓球 · 短柄墙网球 · 壁球 | They play squash on an indoor court.; 壁球; 匹克球 · 乒乓球 · 短柄墙网球 · 壁球; noun | Playing on court selects sport, not food or compression. Re-read target and all four options: retained a single intended translation.  |
| r_4152add36cfb14 / cricket | context/meaning / Recommended | no context; 板球; 曲棍球（草地） · 美式橄榄球 · 冰球 · 板球 | They play cricket at the sports club.; 板球; 曲棍球（草地） · 美式橄榄球 · 冰球 · 板球; noun | Sports-club play selects sport, not insect. Re-read target and all four options: retained a single intended translation.  |
| r_881349d06eba60 / bear | context/meaning / Recommended | no context; 熊; 熊 · 狼 · 狐狸 · 鹿 | A bear walked through the forest.; 熊; 熊 · 狼 · 狐狸 · 鹿; noun | Animal walking in forest excludes tolerate/carry. Re-read target and all four options: retained a single intended translation.  |
| r_4c10400cab5d31 / python | context/meaning / Recommended | no context; 蟒蛇; 蟒蛇 · 眼镜蛇 · 巨蜥 · 短吻鳄 | The python lay beside its eggs.; 蟒蛇; 蟒蛇 · 眼镜蛇 · 巨蜥 · 短吻鳄; noun | Egg-laying animal excludes programming language. Re-read target and all four options: retained a single intended translation.  |
| r_9bfac2caa8efd5 / fencing | context/meaning / Recommended | no context; 击剑; 射击 · 摔跤 · 击剑 · 拳击 | She won a medal in fencing.; 击剑; 射击 · 摔跤 · 击剑 · 拳击; noun | Medal selects sport, not boundary fence. Re-read target and all four options: retained a single intended translation.  |
| r_cf6b177353745e / curling | context/meaning / Recommended | no context; 冰壶; 攀冰 · 冰壶 · 雪车 · 冰上舞蹈 | Our team won the curling match on the ice.; 冰壶; 攀冰 · 冰壶 · 雪车 · 冰上舞蹈; noun | Team match on ice selects sport, not bending hair. Re-read target and all four options: retained a single intended translation.  |
| r_763f2b3c8e5f45 / statistics | context/meaning / Recommended | no context; 统计学; 统计学 · 代数学 · 微积分 · 几何学 | She studies statistics at university.; 统计学; 统计学 · 代数学 · 微积分 · 几何学; noun | University study specifies discipline, not numerical observations. Re-read target and all four options: retained a single intended translation.  |
| r_bf4826cf33ae8e / law | context/meaning / Recommended | no context; 法学; 法学 · 建筑学 · 护理学 · 经济学 | He studies law at university.; 法学; 法学 · 建筑学 · 护理学 · 经济学; noun | University study selects law as discipline. Re-read target and all four options: retained a single intended translation.  |
| r_22c8458f4baae8 / medicine | context/meaning / Recommended | no context; 医学; 医学 · 法学 · 建筑学 · 护理学 | She studies medicine at university.; 医学; 医学 · 法学 · 建筑学 · 护理学; noun | University study selects medicine as discipline, not medication. Re-read target and all four options: retained a single intended translation.  |
| r_40c092588bdfa2 / education | context/meaning / Recommended | no context; 教育学; 会计学 · 教育学 · 农业学 · 护理学 | She has a degree in education.; 教育学; 会计学 · 教育学 · 农业学 · 护理学; noun | Degree specifies academic discipline. Re-read target and all four options: retained a single intended translation.  |
| r_2f1d81c14d84cc / finance | context/meaning / Recommended | no context; 金融学; 金融学 · 市场营销 · 会计学 · 管理学 | She studies finance at university.; 金融学; 金融学 · 市场营销 · 会计学 · 管理学; noun | University study specifies academic discipline. Re-read target and all four options: retained a single intended translation.  |
| r_38eadebddabf09 / management | context/meaning / Recommended | no context; 管理学; 市场营销 · 工程学 · 管理学 · 商业研究 | He studies management at university.; 管理学; 市场营销 · 工程学 · 管理学 · 商业研究; noun | University study specifies academic discipline. Re-read target and all four options: retained a single intended translation.  |
| r_4be9f3c10c07b1 / history | context/meaning / Recommended | no context; 历史学; 历史学 · 文学 · 宗教学 · 哲学 | She studies history at university.; 历史学; 历史学 · 文学 · 宗教学 · 哲学; noun | University study specifies discipline, not personal past. Re-read target and all four options: retained a single intended translation.  |
| r_7e0c29fa452938 / literature | context/meaning / Recommended | no context; 文学; 心理学 · 文学 · 哲学 · 历史学 | He studies literature at university.; 文学; 心理学 · 文学 · 哲学 · 历史学; noun | University study selects literature, not product documentation. Re-read target and all four options: retained a single intended translation.  |
| r_b923b3825a3924 / architecture | context/meaning / Recommended | no context; 建筑学; 医学（学科） · 建筑学 · 法学 · 工程学 | She studies architecture at university.; 建筑学; 医学（学科） · 建筑学 · 法学 · 工程学; noun | University study selects discipline, not system architecture. Re-read target and all four options: retained a single intended translation.  |
| r_e0d5d7259d7b56 / agriculture | context/meaning / Recommended | no context; 农业科学; 农业科学 · 护理学 · 会计学 · 金融学 | He studies agriculture at university.; 农业科学; 农业科学 · 护理学 · 会计学 · 金融学; noun | University study supports the agricultural-science target. Re-read target and all four options: retained a single intended translation.  |
| r_d077782e3ad0f4 / pyramid | context/meaning / Recommended | no context; 棱锥; 棱锥 · 圆锥体 · 圆柱体 · 立方体 | Draw a pyramid in the geometry exercise.; 棱锥; 棱锥 · 圆锥体 · 圆柱体 · 立方体; noun | Geometry exercise specifies solid, not monument. Re-read target and all four options: retained a single intended translation.  |
| r_ffd30a7f4a143a / concrete | context/meaning / Recommended | no context; 混凝土; 陶瓷 · 木材 · 混凝土 · 钢 | The wall is made of concrete.; 混凝土; 陶瓷 · 木材 · 混凝土 · 钢; noun | Material of wall excludes abstract/concrete adjective contrast. Re-read target and all four options: retained a single intended translation.  |
| r_58c37097ae72fa / glass | context/meaning / Recommended | no context; 玻璃; 金属 · 橡胶 · 玻璃 · 塑料 | The bottle is made of glass.; 玻璃; 金属 · 橡胶 · 玻璃 · 塑料; noun | Material of bottle excludes drinking vessel. Re-read target and all four options: retained a single intended translation.  |
| r_f0f2f16dca2c01 / square | context/meaning / Recommended | no context; 正方形; 长方形 · 三角形 · 五边形 · 正方形 | Draw a square on the paper.; 正方形; 长方形 · 三角形 · 五边形 · 正方形; noun | Drawing specifies shape, not public square. Re-read target and all four options: retained a single intended translation.  |
| r_663097e714de81 / country | context/meaning / Recommended | no context; 国家; 省；行政区 · 国家 · 首都 · 大洲 | Japan is a country in Asia.; 国家; 省；行政区 · 国家 · 首都 · 大洲; noun | Named nation selects state, not countryside. Re-read target and all four options: retained a single intended translation.  |
| r_7a642f8d943dbe / bus | context/meaning / Recommended | no context; 公交车; 公交车 · 长途客车 · 小船 · 有轨电车 | The bus stops at every stop along this city route.; 公交车; 公交车 · 长途客车 · 小船 · 有轨电车; noun | Local route with every stop distinguishes city bus from intercity coach. Re-read target and all four options: retained a single intended translation.  |
| r_9dce357966fdc8 / elk | context/meaning / Blocking | no context; 马鹿; 马鹿 · 驼鹿 · 羚羊 · 斑马 | In American English, this animal is called an elk.; 北美马鹿; 北美马鹿 · 驼鹿 · 羚羊 · 斑马; noun | UK elk can mean moose (an existing distractor). Specify American usage and label the key 北美马鹿. Re-read target and all four options: retained a single intended translation.  |
| r_6c3201b556d78f / equestrian | POS / context/meaning / Blocking | no context; 马术; 马术 · 射箭 · 击剑 · 射击 | She competes in equestrian events.; 马术的; 马术的 · 射箭的 · 击剑的 · 射击的; adjective | Adjective modifying events; correct translation must be 马术的 rather than a standalone sport noun. Re-read target and all four options: retained a single intended translation.  |
| r_3069ed5f872027 / canoeing | context/meaning / Blocking | no context; 划独木舟; 划独木舟 · 皮划艇运动 · 赛艇运动 · 帆船运动 | They went canoeing on the lake.; 划独木舟; 划独木舟 · 帆板运动 · 赛艇运动 · 帆船运动; noun | Chinese 皮划艇 is an umbrella category that includes canoeing. Remove overlapping distractor; keep 划独木舟. Re-read target and all four options: retained a single intended translation.  |
| r_e0c3e39274db61 / sunny | POS / Recommended | no context; 晴朗的; 晴朗的 · 多云的 · 下雨的 · 有雾的 | —; 晴朗的; 晴朗的 · 多云的 · 下雨的 · 有雾的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_21abc0eb8d7231 / cloudy | POS / Recommended | no context; 多云的; 刮风的 · 多云的 · 下雨的 · 晴朗的 | —; 多云的; 刮风的 · 多云的 · 下雨的 · 晴朗的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_fb8fb91ff3966d / rainy | POS / Recommended | no context; 下雨的; 多云的 · 下雪的 · 下雨的 · 刮风的 | —; 下雨的; 多云的 · 下雪的 · 下雨的 · 刮风的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_18d438dabdb840 / windy | POS / Recommended | no context; 刮风的; 下雪的 · 下雨的 · 有雾的 · 刮风的 | —; 刮风的; 下雪的 · 下雨的 · 有雾的 · 刮风的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_b8b503a48c0fbd / snowy | POS / Recommended | no context; 下雪的; 下雪的 · 有雾的 · 刮风的 · 潮湿的（空气） | —; 下雪的; 下雪的 · 有雾的 · 刮风的 · 潮湿的（空气）; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_d254de5eb4933f / foggy | POS / Recommended | no context; 有雾的; 干燥的 · 有雾的 · 潮湿的（空气） · 下雪的 | —; 有雾的; 干燥的 · 有雾的 · 潮湿的（空气） · 下雪的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_35b2cd3fad154e / humid | POS / Recommended | no context; 潮湿的（空气）; 有雾的 · 暴风雨的 · 潮湿的（空气） · 干燥的 | —; 潮湿的（空气）; 有雾的 · 暴风雨的 · 潮湿的（空气） · 干燥的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_180698fe103523 / dry | POS / Recommended | no context; 干燥的; 干燥的 · 潮湿的 · 闷热的 · 多云的 | —; 干燥的; 干燥的 · 潮湿的 · 闷热的 · 多云的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_4c1029450b3e66 / stormy | POS / Recommended | no context; 暴风雨的; 暴风雨的 · 晴朗的 · 多云的 · 干燥的 | —; 暴风雨的; 暴风雨的 · 晴朗的 · 多云的 · 干燥的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |
| r_46c6936aa74bbc / freezing | POS / Recommended | no context; 极冷的; 极冷的 · 温暖的 · 温和的 · 闷热的 | —; 极冷的; 极冷的 · 温暖的 · 温和的 · 闷热的; adjective | Correct part-of-speech metadata: weather adjective was incorrectly marked noun. No change to options or frequency. Re-read target and all four options: retained a single intended translation. Semantic content unchanged. |

## All 256 original recognition items: risk register

No context was added mechanically to every polysemous word. For retained items the available options are distinct translations; broader/specific category relations are not treated as interchangeable translations (e.g. rectangle vs square). Birds/animals and specialised sports remain a limited pilot sample.

| Question ID | Target | Key | Disposition |
|---|---|---|---|
| r_c6080d22c2124f | island | 岛屿 | Acceptable: no competing exact translation identified among four choices; retained |
| r_eb2f7f1fa8eff9 | peninsula | 半岛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4794c191524a16 | archipelago | 群岛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_99057216e37aa0 | strait | 海峡 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e0cb4aa16aee02 | gulf | 海湾 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b8e446d2961ffa | bay | 海湾 | Acceptable: no competing exact translation identified among four choices; retained |
| r_82e89b09fba977 | canal | 运河 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f4f8ea68de0524 | river | 河流 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d2db0e1407b891 | lake | 湖泊 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5d3ef47bb59a4b | waterfall | 瀑布 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ca91aabb26f555 | valley | 山谷 | Acceptable: no competing exact translation identified among four choices; retained |
| r_69c6dc49fc8dcf | canyon | 峡谷 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0d2c0046af3cb1 | cliff | 悬崖 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c393434fa89fd2 | plateau | 高原 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1ebc1c6794b2c3 | plain | 平原 | Revised: Recommended; see change record |
| r_d157a8433e62de | glacier | 冰川 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3bd3a7c75fd3fa | equator | 赤道 | Acceptable: no competing exact translation identified among four choices; retained |
| r_a2ee6090078126 | latitude | 纬度 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4e28e0e78a8d2b | longitude | 经度 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e4283cce7bb9d2 | hemisphere | 半球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_70adb7de57112e | continent | 大洲 | Acceptable: no competing exact translation identified among four choices; retained |
| r_663097e714de81 | country | 国家 | Revised: Recommended; see change record |
| r_de953097a54ddd | province | 省；行政区 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0fbe1fa81bf59e | border | 边界 | Acceptable: no competing exact translation identified among four choices; retained |
| r_de8a5a91560c3d | coast | 海岸 | Acceptable: no competing exact translation identified among four choices; retained |
| r_84b64cf2ccfff9 | desert | 沙漠 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b9dfe8de72e6ee | rainforest | 雨林 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b20e069a6d9b27 | lion | 狮子 | Acceptable: no competing exact translation identified among four choices; retained |
| r_8c08405053e9bc | tiger | 老虎 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6f24f8dc9a5b51 | leopard | 豹子 | Acceptable: no competing exact translation identified among four choices; retained |
| r_a301f9db50f23d | cheetah | 猎豹 | Acceptable: no competing exact translation identified among four choices; retained |
| r_697eb22ff5a841 | wolf | 狼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3afde41ab6620b | fox | 狐狸 | Acceptable: no competing exact translation identified among four choices; retained |
| r_881349d06eba60 | bear | 熊 | Revised: Recommended; see change record |
| r_dfeadd732e0360 | deer | 鹿 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9dce357966fdc8 | elk | 马鹿 | Revised: Blocking; see change record |
| r_efa0096f01e534 | moose | 驼鹿 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e79d62a051eb74 | antelope | 羚羊 | Acceptable: no competing exact translation identified among four choices; retained |
| r_89fd6bef17b169 | giraffe | 长颈鹿 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f5e8b5ed8c2501 | zebra | 斑马 | Acceptable: no competing exact translation identified among four choices; retained |
| r_03efeba2932283 | elephant | 大象 | Acceptable: no competing exact translation identified among four choices; retained |
| r_14428dff0d121e | rhinoceros | 犀牛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_40d222e62964a2 | hippopotamus | 河马 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9db2406dbf392a | kangaroo | 袋鼠 | Acceptable: no competing exact translation identified among four choices; retained |
| r_337f000782aef3 | cow | 母牛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7490bf84dcfeae | bull | 公牛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4615d7cefe108b | sheep | 绵羊 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7dd44e1e337be2 | goat | 山羊 | Acceptable: no competing exact translation identified among four choices; retained |
| r_8ef5f9a72287c3 | horse | 马 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d9ef65a98b6610 | donkey | 驴 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4b117461ec52ed | pig | 猪 | Acceptable: no competing exact translation identified among four choices; retained |
| r_54c73b78f4b0cf | rabbit | 兔子 | Acceptable: no competing exact translation identified among four choices; retained |
| r_92bde2d7f0bea8 | chicken | 鸡 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b6a597eb21adff | duck | 鸭 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d90829deeb1213 | goose | 鹅 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1329289a1ca13a | turkey | 火鸡 | Acceptable: no competing exact translation identified among four choices; retained |
| r_789842ed7a1fa5 | eagle | 雕 | Acceptable: no competing exact translation identified among four choices; retained |
| r_342327b44af201 | hawk | 鹰 | Acceptable: no competing exact translation identified among four choices; retained |
| r_59341e1f36c2dc | owl | 猫头鹰 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9f10b110d19220 | falcon | 隼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5956bef42361b2 | penguin | 企鹅 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b4c124580d8918 | ostrich | 鸵鸟 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c8c9fb3957708a | parrot | 鹦鹉 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0e1756f1c927a5 | peacock | 孔雀 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1b7db8b4321fe2 | swan | 天鹅 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7745911b704f63 | flamingo | 火烈鸟 | Acceptable: no competing exact translation identified among four choices; retained |
| r_53b81a5639e7fb | dolphin | 海豚 | Acceptable: no competing exact translation identified among four choices; retained |
| r_655b3fbaf1e637 | whale | 鲸 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0dc2a3acf2c98f | shark | 鲨鱼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9858804a16d679 | seal | 海豹 | Revised: Recommended; see change record |
| r_80575118c4ea54 | octopus | 章鱼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_cfa0d80248d69c | squid | 鱿鱼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5bcb0d9e8b8e64 | jellyfish | 水母 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6fcc41a0e6ddeb | crab | 螃蟹 | Acceptable: no competing exact translation identified among four choices; retained |
| r_fc8b6c86a27e44 | lobster | 龙虾 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b1863e2f6eea01 | shrimp | 虾 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1d3da3f06d3747 | seahorse | 海马 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3020d279d2b439 | snake | 蛇 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0ac68d5ea17615 | cobra | 眼镜蛇 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4c10400cab5d31 | python | 蟒蛇 | Revised: Recommended; see change record |
| r_dcbc2e09114a7c | crocodile | 鳄鱼 | Acceptable: no competing exact translation identified among four choices; retained |
| r_94c6af1c8776fc | alligator | 短吻鳄 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0a5df1872e9dc3 | turtle | 龟 | Acceptable: no competing exact translation identified among four choices; retained |
| r_937e73763bdd4f | tortoise | 陆龟 | Acceptable: no competing exact translation identified among four choices; retained |
| r_636df8552ddbce | frog | 青蛙 | Acceptable: no competing exact translation identified among four choices; retained |
| r_dcb914a5142519 | toad | 蟾蜍 | Acceptable: no competing exact translation identified among four choices; retained |
| r_eadefc2217a563 | salamander | 蝾螈 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f39869dd961d5c | lizard | 蜥蜴 | Acceptable: no competing exact translation identified among four choices; retained |
| r_060ee1b66b5106 | bee | 蜜蜂 | Acceptable: no competing exact translation identified among four choices; retained |
| r_dbc093918cba93 | wasp | 黄蜂 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0c437785c386d5 | butterfly | 蝴蝶 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e10df22453bc3b | moth | 飞蛾 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4f35ed347e19ec | mosquito | 蚊子 | Acceptable: no competing exact translation identified among four choices; retained |
| r_2fcdb795980135 | fly | 苍蝇 | Revised: Recommended; see change record |
| r_97c7465b866731 | ant | 蚂蚁 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e1ea332d1d0cc4 | beetle | 甲虫 | Acceptable: no competing exact translation identified among four choices; retained |
| r_96320bab3cd60f | dragonfly | 蜻蜓 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d6a994e100b052 | grasshopper | 蚱蜢 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5d20d181191528 | spider | 蜘蛛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f9bfb7c048068d | scorpion | 蝎子 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9f80e3d3fbee98 | mammal | 哺乳动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c16194233d328a | reptile | 爬行动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4933a77de0053d | amphibian | 两栖动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_aeae06c21db613 | insect | 昆虫 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4929197f545870 | bird | 鸟类 | Acceptable: no competing exact translation identified among four choices; retained |
| r_137782c791f30d | fish | 鱼类 | Acceptable: no competing exact translation identified among four choices; retained |
| r_dfd09fabfe366e | herbivore | 食草动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_a0ebf66ecdcde8 | carnivore | 食肉动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_37c37f6d0de372 | omnivore | 杂食动物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_61221c7c134381 | predator | 捕食者 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f2dc253e96c61e | prey | 猎物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_54d62b28ca60ec | parasite | 寄生生物 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5537b9b68e63f9 | tennis | 网球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_70cb0f23c9b4c4 | badminton | 羽毛球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1a182002348ca7 | squash | 壁球 | Revised: Recommended; see change record |
| r_5764d3301e12b7 | pickleball | 匹克球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_86d1039cf05f29 | racquetball | 美式壁球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_38107d9d067b5b | basketball | 篮球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7c7424a65570c8 | volleyball | 排球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5d744f79feffec | baseball | 棒球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_32a498d3fe79fd | softball | 垒球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_16031eaaaf2ce0 | rugby | 橄榄球（英式） | Acceptable: no competing exact translation identified among four choices; retained |
| r_4152add36cfb14 | cricket | 板球 | Revised: Recommended; see change record |
| r_6f808aaafb26a8 | handball | 手球 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f7db63fd3b89f2 | sprint | 短跑 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ce8b21920c94e6 | marathon | 马拉松 | Acceptable: no competing exact translation identified among four choices; retained |
| r_dffc3990f0ee69 | hurdles | 跨栏 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7db1854fbac5ca | skiing | 滑雪 | Acceptable: no competing exact translation identified among four choices; retained |
| r_069ca1c772f1b6 | snowboarding | 单板滑雪 | Acceptable: no competing exact translation identified among four choices; retained |
| r_cf6b177353745e | curling | 冰壶 | Revised: Recommended; see change record |
| r_7e8e03d50523d0 | bobsleigh | 雪车 | Acceptable: no competing exact translation identified among four choices; retained |
| r_824dbc1fe86a07 | swimming | 游泳 | Acceptable: no competing exact translation identified among four choices; retained |
| r_260c5586274554 | diving | 跳水 | Revised: Recommended; see change record |
| r_99eb24390a6d57 | snorkelling | 浮潜 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7232727fa66b49 | surfing | 冲浪 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6fe85afd038edf | sailing | 帆船运动 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f33cbb92d9f6bf | rowing | 赛艇运动 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3069ed5f872027 | canoeing | 划独木舟 | Revised: Blocking; see change record |
| r_2531d765a0daa6 | kayaking | 皮划艇运动 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3580dea958b3f4 | hiking | 徒步 | Acceptable: no competing exact translation identified among four choices; retained |
| r_fe84897feab3ca | mountaineering | 登山 | Acceptable: no competing exact translation identified among four choices; retained |
| r_454fde1acbf81f | archery | 射箭 | Acceptable: no competing exact translation identified among four choices; retained |
| r_53f30c0cf9fea1 | shooting | 射击 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9bfac2caa8efd5 | fencing | 击剑 | Revised: Recommended; see change record |
| r_2981f46b8585c7 | boxing | 拳击 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9324dd0919d371 | wrestling | 摔跤 | Acceptable: no competing exact translation identified among four choices; retained |
| r_60e426527c4808 | judo | 柔道 | Acceptable: no competing exact translation identified among four choices; retained |
| r_536f514ac2d8cc | taekwondo | 跆拳道 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f08277e175b819 | karate | 空手道 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e29c7e5d2be197 | gymnastics | 体操 | Acceptable: no competing exact translation identified among four choices; retained |
| r_90947e90da2e2a | weightlifting | 举重 | Acceptable: no competing exact translation identified among four choices; retained |
| r_2c0e456b7b92e1 | powerlifting | 力量举 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6c3201b556d78f | equestrian | 马术 | Revised: Blocking; see change record |
| r_ab6c929a86a650 | physics | 物理学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_37bd41feebce67 | chemistry | 化学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c8a19c6fe71709 | biology | 生物学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ea99073d9b63c1 | geography | 地理学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e30e2a86588a58 | astronomy | 天文学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_27c8e8cf233ca5 | geology | 地质学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f60be5ad314dfc | ecology | 生态学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_763f2b3c8e5f45 | statistics | 统计学 | Revised: Recommended; see change record |
| r_4be9f3c10c07b1 | history | 历史学 | Revised: Recommended; see change record |
| r_7e0c29fa452938 | literature | 文学 | Revised: Recommended; see change record |
| r_46762800f50d2b | philosophy | 哲学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_85bb41b31ef288 | psychology | 心理学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f3a1f8a563d033 | sociology | 社会学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_689bf9f62b3ed6 | anthropology | 人类学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_18ee470b320f6b | archaeology | 考古学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_31bf71cdf06f66 | linguistics | 语言学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_40d87a7b79b448 | economics | 经济学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9e188459c5feae | engineering | 工程学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b923b3825a3924 | architecture | 建筑学 | Revised: Recommended; see change record |
| r_bf4826cf33ae8e | law | 法学 | Revised: Recommended; see change record |
| r_22c8458f4baae8 | medicine | 医学 | Revised: Recommended; see change record |
| r_3387fd92f19ae3 | nursing | 护理学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_40c092588bdfa2 | education | 教育学 | Revised: Recommended; see change record |
| r_e0d5d7259d7b56 | agriculture | 农业科学 | Revised: Recommended; see change record |
| r_b2e0fc66921e69 | accounting | 会计学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_2f1d81c14d84cc | finance | 金融学 | Revised: Recommended; see change record |
| r_f0d783848c25c1 | marketing | 市场营销 | Acceptable: no competing exact translation identified among four choices; retained |
| r_38eadebddabf09 | management | 管理学 | Revised: Recommended; see change record |
| r_1b98d509419abe | music | 音乐 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7da1f6610556dd | drama | 戏剧 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c74bf90a6b8c10 | algebra | 代数学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_82914eb6c8613c | geometry | 几何学 | Acceptable: no competing exact translation identified among four choices; retained |
| r_31856115c25212 | calculus | 微积分 | Acceptable: no competing exact translation identified among four choices; retained |
| r_a8e6063194af40 | circle | 圆形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_25b29ab335d9ab | oval | 椭圆形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c737f2bc89aebf | triangle | 三角形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_f0f2f16dca2c01 | square | 正方形 | Revised: Recommended; see change record |
| r_95888e25ae9eb9 | rectangle | 长方形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_c44c99a10e88eb | pentagon | 五边形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_557666ecd85802 | hexagon | 六边形 | Acceptable: no competing exact translation identified among four choices; retained |
| r_caa1f42cd31c25 | cube | 立方体 | Acceptable: no competing exact translation identified among four choices; retained |
| r_2a053982805f50 | sphere | 球体 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ad639c9342bf0c | cylinder | 圆柱体 | Acceptable: no competing exact translation identified among four choices; retained |
| r_33ffcd9bddd291 | cone | 圆锥体 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d077782e3ad0f4 | pyramid | 棱锥 | Revised: Recommended; see change record |
| r_97a583076251b1 | wood | 木材 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0f27b3f2d7b7aa | metal | 金属 | Acceptable: no competing exact translation identified among four choices; retained |
| r_58c37097ae72fa | glass | 玻璃 | Revised: Recommended; see change record |
| r_f75e794e2c480f | plastic | 塑料 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6248cf2f1c0280 | rubber | 橡胶 | Acceptable: no competing exact translation identified among four choices; retained |
| r_157bde8a42fe19 | leather | 皮革 | Acceptable: no competing exact translation identified among four choices; retained |
| r_efeaf6ff674945 | cotton | 棉 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0bbe2a6333292a | wool | 羊毛 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0b2f753f1ab29a | silk | 丝绸 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4978aab6555768 | ceramic | 陶瓷 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ffd30a7f4a143a | concrete | 混凝土 | Revised: Recommended; see change record |
| r_8e6e16848b9495 | steel | 钢 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5ac5c9892c230c | library | 图书馆 | Acceptable: no competing exact translation identified among four choices; retained |
| r_3f6cc5c5ad0bd7 | museum | 博物馆 | Acceptable: no competing exact translation identified among four choices; retained |
| r_00224e8634703a | gallery | 美术馆；画廊 | Acceptable: no competing exact translation identified among four choices; retained |
| r_53389b97c0a45b | theatre | 剧院 | Acceptable: no competing exact translation identified among four choices; retained |
| r_4edbbef8acce23 | stadium | 体育场 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d7f6ed0357d08f | gymnasium | 体育馆 | Acceptable: no competing exact translation identified among four choices; retained |
| r_13015f7d783f42 | aquarium | 水族馆 | Acceptable: no competing exact translation identified among four choices; retained |
| r_8e773d2012d63a | zoo | 动物园 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d7efdfded022ea | pharmacy | 药店 | Acceptable: no competing exact translation identified among four choices; retained |
| r_d320e9c12bdf1b | clinic | 诊所 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e9cd139baecd7b | hospital | 医院 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7abebdd497a17c | embassy | 大使馆 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1bf93479f2d934 | doctor | 医生（泛称） | Acceptable: no competing exact translation identified among four choices; retained |
| r_7531413718de6f | nurse | 护士 | Acceptable: no competing exact translation identified among four choices; retained |
| r_5346c4a0773e50 | surgeon | 外科医生 | Acceptable: no competing exact translation identified among four choices; retained |
| r_206fcee9cb288e | dentist | 牙医 | Acceptable: no competing exact translation identified among four choices; retained |
| r_9fd1e0b4425d0d | engineer | 工程师 | Acceptable: no competing exact translation identified among four choices; retained |
| r_ac7ac749a3dce2 | architect | 建筑师 | Acceptable: no competing exact translation identified among four choices; retained |
| r_cf3dda74164343 | lawyer | 律师 | Acceptable: no competing exact translation identified among four choices; retained |
| r_07bfe21eaea68b | accountant | 会计师 | Acceptable: no competing exact translation identified among four choices; retained |
| r_975aa728cfb013 | journalist | 记者 | Acceptable: no competing exact translation identified among four choices; retained |
| r_682f8b716f97c6 | mechanic | 机械师 | Acceptable: no competing exact translation identified among four choices; retained |
| r_0a027fa4e35cfc | receptionist | 接待员 | Acceptable: no competing exact translation identified among four choices; retained |
| r_6d7081095f5e02 | professor | 教授 | Acceptable: no competing exact translation identified among four choices; retained |
| r_7a642f8d943dbe | bus | 公交车 | Revised: Recommended; see change record |
| r_ad0c2826c6260c | coach | 长途客车 | Revised: Recommended; see change record |
| r_62693dbc4dac4d | tram | 有轨电车 | Acceptable: no competing exact translation identified among four choices; retained |
| r_af6c22665b9aaa | ferry | 渡轮 | Acceptable: no competing exact translation identified among four choices; retained |
| r_29796f3c704ade | train | 火车 | Revised: Recommended; see change record |
| r_9a8349e4a9a596 | airplane | 飞机 | Acceptable: no competing exact translation identified among four choices; retained |
| r_b8244bffdea9c0 | helicopter | 直升机 | Acceptable: no competing exact translation identified among four choices; retained |
| r_1a9c5268441bc7 | bicycle | 自行车 | Acceptable: no competing exact translation identified among four choices; retained |
| r_a4801fcdb4ab48 | motorcycle | 摩托车 | Acceptable: no competing exact translation identified among four choices; retained |
| r_547e8a82500d9f | boat | 小船 | Acceptable: no competing exact translation identified among four choices; retained |
| r_e0c3e39274db61 | sunny | 晴朗的 | Revised: Recommended; see change record |
| r_21abc0eb8d7231 | cloudy | 多云的 | Revised: Recommended; see change record |
| r_fb8fb91ff3966d | rainy | 下雨的 | Revised: Recommended; see change record |
| r_18d438dabdb840 | windy | 刮风的 | Revised: Recommended; see change record |
| r_b8b503a48c0fbd | snowy | 下雪的 | Revised: Recommended; see change record |
| r_d254de5eb4933f | foggy | 有雾的 | Revised: Recommended; see change record |
| r_35b2cd3fad154e | humid | 潮湿的（空气） | Revised: Recommended; see change record |
| r_180698fe103523 | dry | 干燥的 | Revised: Recommended; see change record |
| r_4c1029450b3e66 | stormy | 暴风雨的 | Revised: Recommended; see change record |
| r_46c6936aa74bbc | freezing | 极冷的 | Revised: Recommended; see change record |
| r_e92765622c7e3c | thunder | 雷声 | Acceptable: no competing exact translation identified among four choices; retained |
| r_90bf91220532c4 | lightning | 闪电 | Acceptable: no competing exact translation identified among four choices; retained |

## All 96 independent items: individual semantic review

Each row includes the sentence and all four choices (key first). Untouched choices need no revision; distractor coexistence in a possible real-world scenario is not the same as synonymy. Short contexts intentionally avoid reading-comprehension load. Rare philosophical words remain specialised, and recognised Chinese translations do not demonstrate productive English.

| Question ID | Source → revision | Severity / original → proposed choices (key first) | Context | Semantic verification |
|---|---|---|---|---|
| independent_know | pilot-1 → pilot-2 / r1 | Acceptable; 知道 · 忘记 · 怀疑 · 猜测 | I know the answer. | 知道答案区别于猜测或怀疑；自然及物动词。 |
| independent_think | pilot-1 → pilot-2 / r1 | Acceptable; 思考 · 模仿 · 记录 · 争吵 | Please think about the question. | think about 指思考，不是记录或模仿。 |
| independent_want | pilot-1 → pilot-2 / r1 | Acceptable; 想要 · 拒绝 · 损坏 · 借出 | They want a larger room. | 想要房间，与拒绝、破坏、借出不等价。 |
| independent_need | pilot-1 → pilot-2 / r1 | Acceptable; 需要 · 浪费 · 提供 · 节省 | We need more time. | 需要时间，不是耗费、提供或节省。 |
| independent_help | pilot-1 → pilot-2 / r1 | Acceptable; 帮助 · 责备 · 阻止 · 忽视 | Can you help our team? | 帮助团队，不是责备、阻拦或忽视。 |
| independent_change | pilot-1 → pilot-2 / r1 | Acceptable; 改变 · 保持 · 隐藏 · 预测 | Please change the date. | 更改日期，不是维持或预测。 |
| independent_keep | pilot-1 → pilot-2 / r1 | Acceptable; 保留 · 丢弃 · 撕毁 · 出售 | You can keep the book. | 保留书本，不是丢弃、撕毁或卖掉。 |
| independent_seem | pilot-1 → pilot-2 / r1 | Acceptable; 似乎 · 变得 · 假装 · 保持 | They seem tired today. | 表现为似乎疲倦，不宣称变得、假装或保持。 |
| independent_explain | pilot-1 → pilot-2 / r1 | Acceptable; 解释 · 撤回 · 隐瞒 · 执行 | Please explain your decision. | 解释决定，不是执行、撤回或隐瞒。 |
| independent_reduce | pilot-1 → pilot-2 / r1 | Acceptable; 减少 · 计算 · 承担 · 估算 | We must reduce the cost. | 降低费用，不是计算、承担或估算。 |
| independent_compare | pilot-1 → pilot-2 / r1 | Acceptable; 比较 · 合并 · 实施 · 取消 | Compare the two plans. | 比较两个方案，不是合并、实施或取消。 |
| independent_protect | pilot-1 → pilot-2 / r1 | Acceptable; 保护 · 复制 · 检查 · 销毁 | We must protect these records. | 保护记录，不是复制、检查或销毁。 |
| independent_improve | pilot-1 → pilot-2 / r1 | Acceptable; 改善 · 暂停 · 购买 · 宣传 | They hope to improve the service. | 改善服务，不是暂停、购买或宣传。 |
| independent_allow | pilot-1 → pilot-2 / r1 | Acceptable; 允许 · 劝阻 · 要求 · 强迫 | They allow visitors to enter. | 允许访客进入，不等于要求或强迫。 |
| independent_refuse | pilot-1 → pilot-2 / r1 | Acceptable; 拒绝 · 接受 · 考虑 · 转交 | She may refuse the offer. | 拒绝邀约，与接受、考虑或转交区分。 |
| independent_depend | pilot-1 → pilot-2 / r1 | Acceptable; 取决于 · 违反 · 改变 · 反映 | The result may depend on the weather. | depend on 表依赖条件，不是改变或反映条件。 |
| independent_infer | pilot-1 → pilot-2 / r1 | Acceptable; 推断 · 删除 · 抄录 · 背诵 | What can we infer from the report? | 依据报告作推断，不是删除、抄录或背诵。 |
| independent_persist | pilot-1 → pilot-2 / r1 | Acceptable; 坚持下去 · 放弃 · 暂停 · 转交 | She chose to persist with the task. | 坚持任务，与放弃、暂停或转交区分。 |
| independent_restrain | pilot-1 → pilot-2 / r1 | Acceptable; 抑制 · 表达 · 解释 · 掩饰 | He tried to restrain his anger. | 约束愤怒不等于仅掩饰愤怒；抑制为本义。 |
| independent_diminish | pilot-1 → pilot-2 / r1 | Acceptable; 减弱 · 转移 · 反复 · 扩大 | The effect may diminish over time. | 影响减弱，不是转移、重复或增强。 |
| independent_reconcile | pilot-1 → pilot-2 / r1 | Acceptable; 调和 · 扩大 · 罗列 · 忽略 | They tried to reconcile their differences. | 调和分歧，不是扩大、罗列或忽略。 |
| independent_allocate | pilot-1 → pilot-2 / r1 | Acceptable; 分配 · 借入 · 冻结 · 清点 | We must allocate the available funds. | 分配资金，不是借入、冻结或清点。 |
| independent_scrutinize | pilot-1 → pilot-2 / r1 | Acceptable; 仔细审查 · 直接批准 · 公开宣传 · 彻底否决 | The panel will scrutinize the proposal. | 仔细审查，不承诺批准或否决。 |
| independent_obscure | pilot-1 → pilot-2 / r1 | Acceptable; 使模糊不清 · 进一步证实 · 清晰概括 · 明确强调 | The wording may obscure the main point. | 措辞使要点不清晰，不是证实或强调。 |
| independent_abrogate | pilot-1 → pilot-2 / r1 | Acceptable; 正式废除 · 重新签订 · 逐条解释 · 暂缓讨论 | The council voted to abrogate the agreement. | 正式废除协议，不是重签、解释或延后讨论。 |
| independent_gainsay | pilot-1 → pilot-2 / r1 | Acceptable; 否认或反驳 · 赞同或支持 · 转述或引用 · 补充或扩展 | Few would gainsay her conclusion. | 否认反驳结论，不是转述、补充或支持。 |
| independent_inveigle | pilot-1 → pilot-2 / r1 | Acceptable; 诱骗 · 禁止 · 惩罚 · 警告 | He tried to inveigle them into joining. | 诱导／诱骗加入，不是禁止、惩罚或警告；中文未涵盖讨好意味，适合有限受测义项。 |
| independent_obfuscate | pilot-1 → pilot-2 / r1 | Acceptable; 使晦涩难懂 · 使广为人知 · 使得到解决 · 使更有说服力 | The statement may obfuscate the issue. | 使问题难懂，不等于解决或加强说服力。 |
| independent_reify | pilot-1 → pilot-2 / r2 | Recommended; 使具体化 · 使合法化 · 使神圣化 · 使简单化 → 将抽象概念当作具体事物 · 将个别案例归纳为一般规则 · 将复杂概念简化为通俗说法 · 将未经证实的假设视为错误 | The model can reify an abstract idea. | 修订避免普通具体化；四项均为抽象思维操作，仅第一项是将抽象物当实体。 |
| independent_adumbrate | pilot-1 → pilot-2 / r1 | Acceptable; 勾勒概貌 · 详细证明 · 彻底否定 · 严格执行 | The notes adumbrate a new approach. | 概略勾勒方法，不等于详细证明或执行。 |
| independent_prevaricate | pilot-1 → pilot-2 / r1 | Acceptable; 含糊其辞地回避 · 坦率地承认 · 明确地指控 · 冷静地询问 | He continued to prevaricate during questioning. | 含糊回避提问，不是坦承、指控或询问。 |
| independent_excoriate | pilot-1 → pilot-2 / r1 | Acceptable; 严厉斥责 · 热情赞扬 · 秘密保护 · 耐心安慰 | She began to excoriate the offender. | 严厉批评犯错者，不是赞扬、保护或安慰。 |
| independent_good | pilot-1 → pilot-2 / r1 | Acceptable; 好的 · 仓促的 · 最终的 · 私人的 | It was a good decision. | 一般正面评价；仓促、最终、私人不是同义释义。 |
| independent_new | pilot-1 → pilot-2 / r1 | Acceptable; 新的 · 旧的 · 昂贵的 · 详细的 | They announced a new plan. | 新方案不等于旧、昂贵、详细。 |
| independent_small | pilot-1 → pilot-2 / r1 | Acceptable; 小的 · 沉重的 · 透明的 · 坚硬的 | They chose a small box. | 尺寸小，不是重量、透明度或硬度。 |
| independent_different | pilot-1 → pilot-2 / r1 | Acceptable; 不同的 · 坚定的 · 成熟的 · 错误的 | We have different opinions. | 意见不同，不是坚定、成熟或错误。 |
| independent_important | pilot-1 → pilot-2 / r1 | Acceptable; 重要的 · 秘密的 · 定期的 · 短暂的 | This is an important meeting. | 重要不等于保密、定期或短暂。 |
| independent_early | pilot-1 → pilot-2 / r1 | Acceptable; 时间早的 · 行驶快的 · 乘客少的 · 路程长的 | We took the early train. | 列车出发时间早，不是速度、乘客数或路程。 |
| independent_possible | pilot-1 → pilot-2 / r1 | Acceptable; 可能的 · 必然的 · 理想的 · 最终的 | That is one possible result. | 可能但不保证必然，也不保证理想或最终。 |
| independent_sure | pilot-1 → pilot-2 / r1 | Acceptable; 确信的 · 好奇的 · 失望的 · 生气的 | Are you sure about the date? | 对日期确信，不是好奇、失望或生气。 |
| independent_careful | pilot-1 → pilot-2 / r1 | Acceptable; 仔细的 · 仓促的 · 大声的 · 重复的 | She gave the document a careful reading. | 阅读仔细，不是仓促、声音大或重复。 |
| independent_useful | pilot-1 → pilot-2 / r1 | Acceptable; 有用的 · 昂贵的 · 复杂的 · 危险的 | This is a useful tool. | 工具有用，不保证其价格、复杂度或安全。 |
| independent_familiar | pilot-1 → pilot-2 / r1 | Acceptable; 熟悉的 · 奇怪的 · 讨厌的 · 保密的 | The name is familiar to me. | 名字熟悉，不是陌生、讨厌或保密。 |
| independent_honest | pilot-1 → pilot-2 / r1 | Acceptable; 诚实的 · 简短的 · 巧妙的 · 含糊的 | She gave an honest answer. | 回答诚实，不是简短、巧妙或含糊。 |
| independent_narrow | pilot-1 → pilot-2 / r1 | Acceptable; 狭窄的 · 弯曲的 · 陡峭的 · 泥泞的 | We walked along a narrow path. | 路径狭窄，不是弯曲、陡峭或泥泞。 |
| independent_equal | pilot-1 → pilot-2 / r1 | Acceptable; 相等的 · 相邻的 · 稳定的 · 独立的 | The two groups are equal in size. | 大小相等，不是相邻、稳定或独立。 |
| independent_patient | pilot-1 → pilot-2 / r1 | Acceptable; 有耐心的 · 严厉的 · 冷漠的 · 骄傲的 | The teacher was patient with us. | 教师有耐心；with us 排除病人名词义。 |
| independent_recent | pilot-1 → pilot-2 / r1 | Acceptable; 最近的 · 遥远的 · 虚构的 · 频繁的 | We discussed recent events. | 事件发生较近，不是远古、虚构或频繁。 |
| independent_plausible | pilot-1 → pilot-2 / r2 | Recommended; 貌似合理的 · 完全无关的 · 极其详细的 · 令人愤怒的 → 看起来合理可信的 · 完全无关的 · 极其详细的 · 令人愤怒的 | That is a plausible explanation. | 修订消除必然虚假的语气；可信度不等于相关性、详尽度或激怒程度。 |
| independent_reluctant | pilot-1 → pilot-2 / r1 | Acceptable; 不情愿的 · 有信心的 · 有义务的 · 迫不及待的 | She was reluctant to speak. | 不情愿发言，不是有信心、有义务或迫不及待。 |
| independent_coherent | pilot-1 → pilot-2 / r1 | Acceptable; 连贯的 · 激烈的 · 简短的 · 独创的 | The essay presents a coherent argument. | 论证连贯不代表激烈、简短或独创。 |
| independent_ambiguous | pilot-1 → pilot-2 / r1 | Acceptable; 有歧义的 · 有说服力的 · 有礼貌的 · 有韵律的 | The wording is ambiguous. | 措辞可作不同解释，不是说服力、礼貌或韵律。 |
| independent_fragile | pilot-1 → pilot-2 / r1 | Acceptable; 脆弱的 · 公平的 · 秘密的 · 复杂的 | Their agreement is fragile. | 协议脆弱的比喻义；不是公平、秘密或复杂。 |
| independent_obsolete | pilot-1 → pilot-2 / r1 | Acceptable; 过时的 · 便携的 · 损坏的 · 借来的 | The equipment is obsolete. | 设备过时不必损坏，不等于便携或借用。 |
| independent_meticulous | pilot-1 → pilot-2 / r1 | Acceptable; 一丝不苟的 · 漠不关心的 · 急于求成的 · 自以为是的 | She is meticulous about records. | 处理记录细致，不是冷漠、求快或自负。 |
| independent_implicit | pilot-1 → pilot-2 / r2 | Recommended; 含蓄的 · 尖锐的 · 公开的 · 不公正的 → 隐含的；未明确表达的 · 尖锐的 · 公开的 · 不公正的 | The criticism was implicit. | 修订为未明确表达，不评价批评是否委婉；尖锐／不公与此维度不同。 |
| independent_recondite | pilot-1 → pilot-2 / r1 | Acceptable; 深奥的 · 乏味的 · 激烈的 · 肤浅的 | The discussion became recondite. | 讨论深奥，不必乏味；浅显和激烈不等价。 |
| independent_jejune | pilot-1 → pilot-2 / r1 | Acceptable; 浅薄幼稚的 · 严谨周密的 · 大胆新颖的 · 深刻犀利的 | The essay offers a jejune argument. | 保留浅薄幼稚义；另有乏味义但未列为竞争选项，仍只测这一义项。 |
| independent_pusillanimous | pilot-1 → pilot-2 / r1 | Acceptable; 胆怯懦弱的 · 傲慢无礼的 · 冷酷残忍的 · 虚荣浮夸的 | They condemned his pusillanimous response. | 反应懦弱，不是傲慢、残酷或虚荣。 |
| independent_inchoate | pilot-1 → pilot-2 / r1 | Acceptable; 初具雏形的 · 已被否决的 · 高度保密的 · 彻底失败的 | The proposal is still inchoate. | still 指初步未成形阶段；初具雏形可接受，未声称方案完整。 |
| independent_contumacious | pilot-1 → pilot-2 / r1 | Acceptable; 抗命不服从的 · 健忘糊涂的 · 诚实可信的 · 多愁善感的 | The judge described him as contumacious. | 司法语境的抗命，不是健忘、诚实或多愁善感。 |
| independent_perspicacious | pilot-1 → pilot-2 / r1 | Acceptable; 洞察力敏锐的 · 举止优雅的 · 性格温顺的 · 身手敏捷的 | She is a perspicacious observer. | 观察者洞察敏锐，不是优雅、温顺或动作敏捷。 |
| independent_ineffable | pilot-1 → pilot-2 / r1 | Acceptable; 难以言表的 · 稍纵即逝的 · 虚假装出的 · 意料之中的 | He felt an ineffable joy. | 喜悦难言表，不意味着短暂、虚假或预期内。 |
| independent_inveterate | pilot-1 → pilot-2 / r1 | Acceptable; 积习难改的 · 初次尝试的 · 谨慎保守的 · 偶尔参与的 | He is an inveterate gambler. | 赌徒的长期积习，不是初次、保守或偶尔。 |
| independent_idea | pilot-1 → pilot-2 / r1 | Acceptable; 想法 · 规定 · 承诺 · 证据 | She shared an idea with the group. | 想法不等同于规定、承诺或证据。 |
| independent_reason | pilot-1 → pilot-2 / r1 | Acceptable; 原因 · 后果 · 时长 · 地点 | What was the reason for the delay? | 延迟原因，不是后果、时长或地点。 |
| independent_problem | pilot-1 → pilot-2 / r1 | Acceptable; 问题 · 方案 · 结果 · 约定 | We discussed the problem. | 讨论问题，不等同于解决方案、结果或约定。 |
| independent_information | pilot-1 → pilot-2 / r1 | Acceptable; 信息 · 设备 · 资金 · 人手 | We need more information. | 所需信息，不是设备、资金或人员。 |
| independent_chance | pilot-1 → pilot-2 / r1 | Acceptable; 机会 · 责任 · 愿望 · 能力 | She had a chance to speak. | 发言机会，不必然有责任、意愿或能力。 |
| independent_result | pilot-1 → pilot-2 / r1 | Acceptable; 结果 · 过程 · 原因 · 标准 | They checked the result. | 检查结果，不是过程、原因或标准。 |
| independent_hope | pilot-1 → pilot-2 / r1 | Acceptable; 希望 · 耐心 · 记忆 · 信任 | They have not lost hope. | 希望不同于耐心、记忆或信任。 |
| independent_truth | pilot-1 → pilot-2 / r1 | Acceptable; 真相 · 计划 · 条件 · 理由 | She told us the truth. | 告知真相，不是计划、条件或理由。 |
| independent_evidence | pilot-1 → pilot-2 / r1 | Acceptable; 证据 · 要求 · 猜测 · 建议 | The report contains new evidence. | 证据不同于要求、猜测或建议。 |
| independent_purpose | pilot-1 → pilot-2 / r1 | Acceptable; 目的 · 时间 · 路线 · 费用 | What is the purpose of this visit? | 访问目的，不是时间、路线或费用。 |
| independent_effort | pilot-1 → pilot-2 / r1 | Acceptable; 努力 · 运气 · 许可 · 经验 | The task requires effort. | 任务需努力，不等同于运气、许可或经验。 |
| independent_benefit | pilot-1 → pilot-2 / r1 | Acceptable; 益处 · 代价 · 风险 · 原因 | They discussed the benefit of the change. | 变更益处，不是代价、风险或原因。 |
| independent_freedom | pilot-1 → pilot-2 / r1 | Acceptable; 自由 · 名誉 · 财富 · 传统 | They value their freedom. | 自由不同于声誉、财富或传统。 |
| independent_advice | pilot-1 → pilot-2 / r1 | Acceptable; 建议 · 道歉 · 许可 · 保证 | She asked him for advice. | 寻求建议，不是道歉、许可或保证。 |
| independent_risk | pilot-1 → pilot-2 / r1 | Acceptable; 风险 · 收益 · 目的 · 期限 | They considered the risk. | 风险不同于收益、目的或期限。 |
| independent_trust | pilot-1 → pilot-2 / r1 | Acceptable; 信任 · 竞争 · 习惯 · 利益 | Their relationship is based on trust. | 关系中的信任，不是竞争、习惯或利益。 |
| independent_uncertainty | pilot-1 → pilot-2 / r1 | Acceptable; 不确定性 · 不公平 · 不耐烦 · 不诚实 | The news created uncertainty. | 不确定性，不是不公平、焦躁或不诚实。 |
| independent_prejudice | pilot-1 → pilot-2 / r1 | Acceptable; 偏见 · 证据 · 规则 · 动机 | The report examines prejudice. | 偏见，不是证据、规则或动机。 |
| independent_integrity | pilot-1 → pilot-2 / r1 | Acceptable; 正直 · 才智 · 勤奋 · 幽默 | Her integrity is widely respected. | Her/respected 选择人格正直义，未测结构完整性。 |
| independent_discrepancy | pilot-1 → pilot-2 / r1 | Acceptable; 不一致 · 增长 · 重复 · 遗漏 | They noticed a discrepancy in the figures. | 数据不一致，增长、重复或遗漏可造成差异但不等价。 |
| independent_autonomy | pilot-1 → pilot-2 / r1 | Acceptable; 自治权 · 影响力 · 知名度 · 稳定性 | The institution seeks greater autonomy. | 机构自治，不是影响力、知名度或稳定性。 |
| independent_scarcity | pilot-1 → pilot-2 / r1 | Acceptable; 匮乏 · 污染 · 分配 · 储存 | They discussed the scarcity of water. | 水缺乏，不是污染、分配或储存。 |
| independent_resilience | pilot-1 → pilot-2 / r1 | Acceptable; 恢复力 · 创造力 · 影响力 · 吸引力 | The community showed resilience. | 群体恢复应对能力，不是创造、影响或吸引力；未测材料弹性。 |
| independent_consensus | pilot-1 → pilot-2 / r1 | Acceptable; 共识 · 僵局 · 结盟 · 妥协方案 | The committee reached a consensus. | 委员会取得共识，不保证通过妥协达成；共识不是妥协方案本身。 |
| independent_obduracy | pilot-1 → pilot-2 / r1 | Acceptable; 顽固 · 胆怯 · 虚荣 · 健忘 | His obduracy frustrated the negotiators. | 顽固令谈判受阻，与胆怯、虚荣或健忘不同。 |
| independent_perfidy | pilot-1 → pilot-2 / r1 | Acceptable; 背信弃义 · 挥霍无度 · 鲁莽冲动 · 好逸恶劳 | They accused him of perfidy. | 背信弃义，不是浪费、冲动或懒惰。 |
| independent_turpitude | pilot-1 → pilot-2 / r1 | Acceptable; 道德败坏 · 道德冲突 · 道德说教 · 道德责任 | The charge involved moral turpitude. | moral 限定道德败坏；不是道德冲突、说教或责任。 |
| independent_probity | pilot-1 → pilot-2 / r1 | Acceptable; 廉正 · 能力 · 资历 · 品位 | Her probity was never questioned. | 廉正／正直，不是能力、资历或品位。 |
| independent_mendacity | pilot-1 → pilot-2 / r1 | Acceptable; 惯于说谎 · 缺乏耐心 · 过度自信 · 不善交际 | His mendacity damaged his reputation. | 惯于说谎使声誉受损，不等同于不耐心、自信或不善交际。 |
| independent_aporia | pilot-1 → pilot-2 / r1 | Acceptable; 难解的疑难 · 基本的公理 · 明确的结论 · 实际的案例 | The philosopher explored an aporia. | 哲学疑难义可接受；中文难解的疑难略重复，保留准确性，非全义项覆盖。 |
| independent_quiddity | pilot-1 → pilot-2 / r1 | Acceptable; 本质特性 · 经济价值 · 历史来源 · 实际用途 | The discussion concerned the quiddity of the object. | 对象本质，不是经济价值、历史或用途；明确哲学讨论。 |
| independent_vacillation | pilot-1 → pilot-2 / r1 | Acceptable; 犹豫不决 · 盲目自信 · 强烈愤怒 · 漫不经心 | His vacillation delayed the decision. | 决策犹豫，不是自信、愤怒或不在意。 |

## All 12 applications: individual semantic review

Source pilot-1-display-2 → pilot-2-quality. For paraphrases the review compares quantity, time, degree, comparator, causal claim, certainty and purpose vs achieved result. Options are key first.

### app_0 — context, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The report describes the impact of traffic on local air quality. / 这里 impact 最接近哪个意思？
- Original options: 影响 / 来源 / 范围 / 时间
- Proposed: The report describes the impact of traffic on local air quality. / 这里 impact 最接近哪个意思？
- Proposed options: 影响 / 来源 / 范围 / 时间
- Verification: impact of traffic on air quality 表影响。来源、范围、时间均是可读的报告维度，未构成 impact 的同义义项；保留。

### app_1 — context, revision 1

- Severity: Acceptable (retained with limits below).
- Original: Access to the laboratory is restricted during maintenance. / 这里 restricted 表示什么？
- Original options: 受到限制的 / 得到鼓励的 / 需要预约的 / 完全免费的
- Proposed: Access to the laboratory is restricted during maintenance. / 这里 restricted 表示什么？
- Proposed options: 受到限制的 / 得到鼓励的 / 需要预约的 / 完全免费的
- Verification: restricted 表受限，预约可能是限制方式但原句没有预约信息；鼓励与免费均非同义释义。保留，不把情境可能发生的事等同于词义。

### app_2 — context, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The researchers found a significant difference between the two groups. / 这里 significant 最接近哪个意思？
- Original options: 显著的 / 偶然的 / 暂时的 / 相反的
- Proposed: The researchers found a significant difference between the two groups. / 这里 significant 最接近哪个意思？
- Proposed options: 显著的 / 偶然的 / 暂时的 / 相反的
- Verification: significant difference 可指统计显著／值得关注的差异，显著的覆盖这里目标；偶然、暂时、相反不等价。题干未给 p 值，不把此题解释为统计概念测量。

### app_3 — context, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The city introduced an alternative route for cyclists. / 这里 alternative 最接近哪个意思？
- Original options: 可供替代的 / 必须使用的 / 最短的 / 收费的
- Proposed: The city introduced an alternative route for cyclists. / 这里 alternative 最接近哪个意思？
- Proposed options: 可供替代的 / 必须使用的 / 最短的 / 收费的
- Verification: alternative route 表另一个可替代的路线，不保证最短、强制或收费；保留。

### app_4 — paraphrase, revision 2

- Severity: Recommended (fixed).
- Original: The number of available rental homes declined over the decade. / 哪句话保留了原句的意思？
- Original options: Fewer homes were available to rent after ten years. / More people bought homes during the decade. / The price of renting a home fell over ten years. / The size of rental homes decreased during the decade.
- Proposed: The number of available rental homes declined over the decade. / 哪句话保留了原句的意思？
- Proposed options: At the end of the decade, fewer homes were available for rent than at the beginning. / More people bought homes during the decade. / The price of renting a home fell over ten years. / The size of rental homes decreased during the decade.
- Verification: 修正 decade 的首末比较，保留可租房数量减少。其他三项分别引入购房人数、价格、面积，均无原句支持；没有添加因果或全程单调趋势。

### app_5 — paraphrase, revision 1

- Severity: Acceptable (retained with limits below).
- Original: Attendance at the workshop is optional. / 哪句话保留了原句的意思？
- Original options: People can choose whether to attend the workshop. / People must obtain permission to attend the workshop. / Everyone is required to attend the workshop. / Only selected people may attend the workshop.
- Proposed: Attendance at the workshop is optional. / 哪句话保留了原句的意思？
- Proposed options: People can choose whether to attend the workshop. / People must obtain permission to attend the workshop. / Everyone is required to attend the workshop. / Only selected people may attend the workshop.
- Verification: optional 允许选择是否参加；许可要求、必须参加、仅指定人参加均非等价。没有扩大为免费或无须报名。

### app_6 — paraphrase, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The findings are consistent with those of an earlier study. / 哪句话保留了原句的意思？
- Original options: The results agree with the earlier research. / The results contradict the earlier research. / The results were copied from the earlier research. / The results replace all earlier research.
- Proposed: The findings are consistent with those of an earlier study. / 哪句话保留了原句的意思？
- Proposed options: The results agree with the earlier research. / The results contradict the earlier research. / The results were copied from the earlier research. / The results replace all earlier research.
- Verification: consistent with 与先前研究一致，不是相矛盾、抄袭或替代所有研究；不声称完全相同或因果联系。

### app_7 — paraphrase, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The policy aims to reduce household energy consumption. / 哪句话保留了原句的意思？
- Original options: The policy is intended to help homes use less energy. / The policy requires homes to produce more energy. / The policy makes energy cheaper for every household. / The policy has already stopped all household energy use.
- Proposed: The policy aims to reduce household energy consumption. / 哪句话保留了原句的意思？
- Proposed options: The policy is intended to help homes use less energy. / The policy requires homes to produce more energy. / The policy makes energy cheaper for every household. / The policy has already stopped all household energy use.
- Verification: aims/intended 均为目标，减少家庭能耗不保证已实现；生产、降价及停止全部能耗不等价。极端 all 选项较易，保留作为试测干扰，未宣称高区分度。

### app_8 — collocation, revision 2

- Severity: Recommended (fixed).
- Original: The team will ___ research into urban air pollution. / 选出最自然、符合句意的搭配。
- Original options: conduct / commit / compose / construct
- Proposed: The team plans to study urban air pollution. / 哪句话使用了表示“开展研究”的搭配，最符合这个计划？
- Proposed options: The team will conduct research into urban air pollution. / The team will fund research into urban air pollution. / The team will review research into urban air pollution. / The team will publish research into urban air pollution.
- Verification: 重写为完整自然句对照。conduct=开展研究；fund 只资助、review 审阅已有研究、publish 发布成果都不等于执行研究。移除 commit/compose/construct research 的机械不搭配，保留 conduct research 核心目标。

### app_9 — collocation, revision 1

- Severity: Acceptable (retained with limits below).
- Original: Poor ventilation can ___ a risk to health. / 选出最自然、符合句意的搭配。
- Original options: pose / rise / do / take
- Proposed: Poor ventilation can ___ a risk to health. / 选出最自然、符合句意的搭配。
- Proposed options: pose / rise / do / take
- Verification: pose a risk 表造成风险；rise 不及物不能带 a risk，take a risk 表冒险者承担风险，do a risk 非标准搭配。仍可利用语法排除，保留为低负担搭配题，未宣称纯词义或高难度。

### app_10 — collocation, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The city plans to ___ measures to improve road safety. / 选出最自然、符合句意的搭配。
- Original options: take / make / give / hold
- Proposed: The city plans to ___ measures to improve road safety. / 选出最自然、符合句意的搭配。
- Proposed options: take / make / give / hold
- Verification: 城市采取措施为 take measures；make/give/hold measures 不表达采取行动。保留基础搭配，错误选项的组合不成立正是受测目标。

### app_11 — collocation, revision 1

- Severity: Acceptable (retained with limits below).
- Original: The company must ___ its limited resources among the three projects. / 选出最自然、符合句意的搭配。
- Original options: allocate / consume / exhaust / collect
- Proposed: The company must ___ its limited resources among the three projects. / 选出最自然、符合句意的搭配。
- Proposed options: allocate / consume / exhaust / collect
- Verification: allocate resources among projects 为分配资源；consume/exhaust 使用／耗尽不等于分配，collect 收集不等于分配。保留，among 也提供搭配线索。

## All 12 family items: individual semantic review

Source pilot-1-display-2 → pilot-2-quality, all revision 1 (no content changes). Each base is a verb and each derivative a noun. The distractors within each item are comparable actions/results. Paired meanings naturally correlate: knowing a root can help recognise the derivative. That is part of this narrow task; it is **not** evidence of mastering derivation rules, the entire family, active use or total family size. No additional questions were added.

| Question ID | POS / severity | Context | All choices (key first) | Verification |
|---|---|---|---|---|
| family_analyse_base | verb / Acceptable | The researchers will analyse the survey results. | 分析 · 公布 · 收集 · 预测 | analyse 是分析结果，不等于公布、收集、预测。 |
| family_analyse_derived | noun / Acceptable | The analysis was included in the final report. | 分析 · 结论 · 建议 · 预测 | analysis 是报告内的分析；结论、建议、预测是其他报告内容，不能直接替换词义。 |
| family_interpret_base | verb / Acceptable | How should we interpret these findings? | 解释其含义 · 核实其来源 · 记录其顺序 · 扩大其范围 | interpret findings 是解释含义，不是核来源、记顺序、扩范围。 |
| family_interpret_derived | noun / Acceptable | The article offers a different interpretation of the evidence. | 对含义的解释 · 对来源的核实 · 对数量的估算 · 对事实的否认 | interpretation of evidence 是解释，不等于验证来源、估数量、否认事实；这些均可为不同证据处理行为。 |
| family_assess_base | verb / Acceptable | The committee will assess the proposal. | 评估 · 执行 · 起草 · 撤回 | assess proposal 评估方案，不等于执行、起草、撤回。 |
| family_assess_derived | noun / Acceptable | The assessment will be published next week. | 评估 · 实施 · 申请 · 修改 | assessment 是评估／评估结果，可被发布；实施、申请、修改不等价。 |
| family_expand_base | verb / Acceptable | The college plans to expand its library. | 扩大 · 关闭 · 搬迁 · 检查 | expand library 扩大图书馆，不是关闭、搬迁或检查。 |
| family_expand_derived | noun / Acceptable | The expansion of the service will begin in July. | 扩展 · 暂停 · 更换 · 维修 | expansion of service 是扩展；暂停、更换、维修不是等义表达。 |
| family_consume_base | verb / Acceptable | The new machines consume less fuel. | 消耗 · 储存 · 生产 · 运输 | consume fuel 消耗燃料，不是储存、生产或运输。 |
| family_consume_derived | noun / Acceptable | Fuel consumption was measured throughout the trial. | 消耗量 · 储存量 · 生产量 · 运输量 | consumption 被测量时可指消耗量；储存、生产、运输量都是同类但不同指标。 |
| family_respond_base | verb / Acceptable | How did the residents respond to the proposal? | 作出回应 · 提出修改 · 直接批准 · 详细描述 | respond to proposal 作出回应，不保证修改、批准或详细描述；后者可能是回应方式但并非词义。 |
| family_respond_derived | noun / Acceptable | The response to the survey was unexpected. | 回应 · 目的 · 内容 · 时间 | response to survey 为回应；目的、内容、时间是调查的其他属性，不等价。 |

## Reference checks and licensing

Consulted 2026-12-11 to verify disputed meanings, not imported as a test bank. Definitions/examples remain their publishers' copyrighted material; revised sentences and Chinese wording are original editorial content, not a claim to license a dictionary. No dictionary text bulk-copied. Existing wordfreq license and provenance remain in [ASSESSMENT-DATA](../ASSESSMENT-DATA.md) and [wordfreq notice](wordfreq-notice.txt). Count unit remains one tested word-form sense; family rows count sampled pairs.

- [Cambridge plausible](https://dictionary.cambridge.org/dictionary/english/plausible?topic=believable): believable explanation does not necessarily imply deception.
- [Cambridge implicit](https://dictionary.cambridge.org/dictionary/english/implicit): indirect/unexpressed sense differs from complete trust.
- [Cambridge reify](https://dictionary.cambridge.org/dictionary/english/reify): treating an abstract concept as real/concrete.
- [Cambridge elk](https://dictionary.cambridge.org/us/dictionary/english/elk): US wapiti versus UK moose confirms the original competing key.
- [Cambridge equestrian](https://dictionary.cambridge.org/dictionary/english/equestrian?topic=horse-riding): adjective, horse-riding context.
- [Cambridge jejune](https://dictionary.cambridge.org/dictionary/english/jejune?topic=boredom-tedium-and-boring-things): childish/simple and dull senses; retained first sense with no competing dull option.

## Remaining limits and merge review

All identified Blocking items (elk, canoeing, equestrian) have editorial fixes above; semantic ambiguity is not something structural tests can certify absent. Independent teacher review is still unperformed. Context and corrected POS may change empirical item difficulty; do not pool r1/r2 results as if equivalent. Pilot distractor strength and response distributions require learner data. conduct now uses natural full-sentence distinctions; other basic collocations still allow grammar-assisted elimination. No attempt to make all items equally difficult or to infer sense frequency. Optional teacher review should particularly check rare terms, Chinese category labels and naturalness of revised distractors.

Historical snapshot regression uses real pre-quality code at the stated commit, not newly generated old-looking content. Tests assert old rental wording/key, continuation and completed report bytes remain unchanged, and teacher review reads the frozen snapshot. Structure and browser checks are recorded separately in [final verification](../ASSESSMENT-FINAL-REVIEW.md).
