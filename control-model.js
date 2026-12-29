export const defaults = Object.freeze({siteMaintenance:false,androidMaintenance:false,pcMaintenance:false,multiplayerMaintenance:false,androidEnabled:true,pcEnabled:true,announcement:'',maintenanceMessage:'Estamos preparando melhorias. Tente novamente mais tarde.',version:'6.2',changelog:'',mandatory:false});
export const keys=Object.keys(defaults);
export function normalize(data={}){return Object.fromEntries(keys.map(k=>[k,typeof data[k]===typeof defaults[k]?data[k]:defaults[k]]));}
