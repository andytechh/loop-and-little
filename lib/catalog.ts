export type Product={slug:string;name:string;category:'small'|'large'|'random';description:string;price_centavos:number;stock:number;photo?:string;is_hidden?:boolean};
export const demoProducts:Product[]=[
 {slug:'small-hirono',name:'Small Hirono',category:'small',description:'A pocket-sized clay collectible. Sample listing.',price_centavos:24900,stock:8},
 {slug:'large-hirono',name:'Large Hirono',category:'large',description:'A bigger clay collectible with more room for detail. Sample listing.',price_centavos:39900,stock:5},
 {slug:'random-design',name:'Random Design',category:'random',description:'A surprise clay design. The exact piece is selected by the maker. Sample listing.',price_centavos:19900,stock:10},
];
export const money=(v:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:v%100===0?0:2}).format(v/100);
