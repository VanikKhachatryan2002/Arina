// The first three wire IDs are used by older clients and traffic.
export const classics=[
  {title:"Купе",paint:"#365dad",top:34,power:9.5,height:1.36,length:4.54,slip:.68},
  {title:"Седан",paint:"#bec5cb",top:30,power:7.8,height:1.5,length:4.88,slip:.57},
  {title:"Внедорожник",paint:"#ede3c9",top:27,power:6.8,height:1.83,length:4.78,slip:.44}
];
// Dimensions in metres, game speeds in m/s. Cabin stations are fractions of half-length.
export const collection=[
  {title:"Вулкан",kind:"Карбоновый гиперкар",paint:"#34373e",accent:"#ff7426",top:35,power:10.2,slip:.71,height:1.14,length:4.66,width:2.06,radius:.362,belt:.76,nose:.52,cabin:[-.64,-.16,.16,.71]},
  {title:"Альпина",kind:"Киберспорткар",paint:"#271b37",top:32,power:8.6,slip:.61,height:1.46,length:4.91,width:1.92,radius:.347,belt:.97,nose:.79,cabin:[-.53,-.19,.35,.77]},
  {title:"Гранат",kind:"Электрический гиперкар",paint:"#edf1f2",top:31,power:9.1,slip:.53,height:1.51,length:4.99,width:1.96,radius:.36,belt:1,nose:.8,cabin:[-.61,-.22,.26,.86]},
  {title:"Базальт",kind:"Премиальный внедорожник",paint:"#efefef",top:26,power:6.2,slip:.4,height:1.99,length:4.7,width:1.97,radius:.43,belt:1.23,nose:1.21,cabin:[-.44,-.32,.91,.98]},
  {title:"Шалфей",kind:"Представительский седан",paint:"#15181e",top:29,power:8.1,slip:.46,height:1.69,length:4.58,width:1.92,radius:.382,belt:1.07,nose:.89,cabin:[-.64,-.24,.52,.91]},
  {title:"Титан",kind:"Купе-кроссовер",paint:"#e6ebee",top:31,power:8.4,slip:.5,height:1.72,length:4.91,width:2.03,radius:.405,belt:1.13,nose:.99,cabin:[-.54,-.2,.21,.85]},
  {title:"Оникс",kind:"Спортивный седан",paint:"#0c0e14",top:34,power:9.6,slip:.69,height:1.35,length:4.83,width:2.03,radius:.358,belt:.93,nose:.73,cabin:[-.46,-.13,.28,.76]}
];
export const touring=[
  {title:"Ретро",kind:"Туринг 1920-х годов",paint:"#654532",top:21,power:5.6,height:2.96,length:4.5,slip:.42},
  {title:"Лазурь",kind:"Кабриолет",paint:"#eeeae2",top:32,power:8.7,height:1.45,length:4.88,slip:.59},
  {title:"Автобус",kind:"Городской автобус",paint:"#437e99",top:19,power:4.1,height:3.02,length:8,width:2.58,slip:.4,seat:[.55,1.22,-2.96]},
  {title:"Патруль",kind:"Полиция",paint:"#213456",top:35,power:9.5,height:1.39,length:4.5,width:2.2,slip:.6,seat:[.42,.46,-.14]},
  {title:"Пожарная",kind:"Пожарная машина",paint:"#ce2425",top:21,power:4.8,height:3.18,length:7.2,width:2.61,slip:.4,seat:[.58,1.34,-2.36]},
  {title:"Скорая",kind:"Скорая помощь",paint:"#c92528",top:27,power:6.4,height:2.55,length:6,width:2.44,slip:.42,seat:[.51,.86,-1.32]}
];
export const cars=[...classics,...collection,...touring];
