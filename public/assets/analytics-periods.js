// Shared between the dashboard and server validation. Values are rolling days.
export const analyticsPeriods = [
 {value:10/1440,label:'Últimos 10 minutos'},
 {value:20/1440,label:'Últimos 20 minutos'},
 {value:30/1440,label:'Últimos 30 minutos'},
 {value:3/24,label:'Últimas 3 horas'},
 {value:4/24,label:'Últimas 4 horas'},
 {value:1,label:'Últimas 24 horas'},
 {value:7,label:'Últimos 7 dias'},
 {value:30,label:'Últimos 30 dias'},
];
export const analyticsPeriod=value=>analyticsPeriods.some(period=>period.value===value)?value:7;
