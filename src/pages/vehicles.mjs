// The first three wire IDs are used by older clients and traffic.
export const classics=[
  {title:"Купе",paint:"#bb263d",top:34,power:9.5,height:1.36,length:4.54,slip:.68},
  {title:"Седан",paint:"#23466e",top:30,power:7.8,height:1.5,length:4.88,slip:.57},
  {title:"Внедорожник",paint:"#ede3c9",top:27,power:6.8,height:1.83,length:4.78,slip:.44}
];
// Dimensions in metres, game speeds in m/s. Cabin stations are fractions of half-length.
export const collection=[
  {title:"Вулкан",kind:"Карбоновый гиперкар",paint:"#34373e",accent:"#ff7426",top:35,power:10.2,slip:.71,height:1.14,length:4.66,width:2.06,radius:.362,belt:.76,nose:.52,cabin:[-.64,-.16,.16,.71]},
  {title:"Альпина",kind:"Спортивный седан",paint:"#eff2f5",top:32,power:8.6,slip:.61,height:1.46,length:4.91,width:1.92,radius:.347,belt:.97,nose:.79,cabin:[-.53,-.19,.35,.77]},
  {title:"Гранат",kind:"Электрический седан",paint:"#b40f28",top:31,power:9.1,slip:.53,height:1.51,length:4.99,width:1.96,radius:.36,belt:1,nose:.8,cabin:[-.61,-.22,.26,.86]},
  {title:"Базальт",kind:"Внедорожник 4×4",paint:"#111318",top:26,power:6.2,slip:.4,height:1.99,length:4.7,width:1.97,radius:.43,belt:1.23,nose:1.21,cabin:[-.44,-.32,.91,.98]},
  {title:"Шалфей",kind:"Электрокроссовер",paint:"#9bb4a4",top:29,power:8.1,slip:.46,height:1.69,length:4.58,width:1.92,radius:.382,belt:1.07,nose:.89,cabin:[-.64,-.24,.52,.91]},
  {title:"Титан",kind:"Купе-кроссовер",paint:"#797f89",top:31,power:8.4,slip:.5,height:1.72,length:4.91,width:2.03,radius:.405,belt:1.13,nose:.99,cabin:[-.54,-.2,.21,.85]},
  {title:"Оникс",kind:"Широкое спорткупе",paint:"#0c0e14",top:34,power:9.6,slip:.69,height:1.35,length:4.83,width:2.03,radius:.358,belt:.93,nose:.73,cabin:[-.46,-.13,.28,.76]}
];
export const cars=[...classics,...collection];
